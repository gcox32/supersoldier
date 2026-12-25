#!/usr/bin/env swift
//
// scripts/clip-media.swift
// Reusable macOS AVFoundation CLI for probing videos, generating timestamped
// contact sheets, extracting still frames, and trimming web/iOS-ready MP4 clips.
//
// Usage:
//   swift scripts/clip-media.swift probe <input>
//   swift scripts/clip-media.swift sheet <input> --out <sheet.jpg> [--start 0] [--end <dur>] [--interval 10] [--cols 5] [--thumb-width 320]
//   swift scripts/clip-media.swift frame <input> --at <sec> --out <frame.jpg> [--width <px>]
//   swift scripts/clip-media.swift trim  <input> --start <sec> --end <sec> --out <clip.mp4> [--mute] [--preset 720p|1080p|medium|passthrough]
//
// Timestamps accept seconds (e.g. 152.5) or MM:SS(.ms) (e.g. 2:32.5).

import AVFoundation
import AppKit
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

func fail(_ msg: String) -> Never {
    FileHandle.standardError.write(Data("Error: \(msg)\n".utf8))
    exit(1)
}

func printUsage() {
    let usage = """
    Usage:
      swift scripts/clip-media.swift probe <input>
      swift scripts/clip-media.swift sheet <input> --out <sheet.jpg> [--start <s>] [--end <s>] [--interval <s>] [--cols <n>] [--thumb-width <px>]
      swift scripts/clip-media.swift frame <input> --at <s> --out <frame.jpg> [--width <px>]
      swift scripts/clip-media.swift trim  <input> --start <s> --end <s> --out <clip.mp4> [--mute] [--preset 720p|1080p|medium|passthrough]

    Timestamps accept seconds (e.g. 152.5) or MM:SS(.ms) (e.g. 2:32.5).
    """
    print(usage)
}

func parseTime(_ raw: String) -> Double {
    let parts = raw.split(separator: ":").map(String.init)
    if parts.count == 1, let v = Double(parts[0]) {
        return v
    } else if parts.count == 2, let m = Double(parts[0]), let s = Double(parts[1]) {
        return m * 60.0 + s
    } else if parts.count == 3, let h = Double(parts[0]), let m = Double(parts[1]), let s = Double(parts[2]) {
        return h * 3600.0 + m * 60.0 + s
    }
    fail("Invalid timestamp '\(raw)'. Use seconds (e.g. 95.5) or MM:SS(.ms) (e.g. 1:35.5).")
}

func formatTime(_ seconds: Double) -> String {
    let totalMs = Int((seconds * 100).rounded())
    let mins = totalMs / 6000
    let secs = (totalMs % 6000) / 100
    let cs = totalMs % 100
    if cs == 0 {
        return String(format: "%02d:%02d", mins, secs)
    }
    return String(format: "%02d:%02d.%02d", mins, secs, cs)
}

func parseFlags(_ args: [String]) -> (flags: [String: String], bools: Set<String>) {
    var flags: [String: String] = [:]
    var bools: Set<String> = []
    var i = 0
    while i < args.count {
        let arg = args[i]
        if arg.hasPrefix("--") {
            let key = String(arg.dropFirst(2))
            if i + 1 < args.count && !args[i + 1].hasPrefix("--") {
                flags[key] = args[i + 1]
                i += 2
            } else {
                bools.insert(key)
                i += 1
            }
        } else {
            i += 1
        }
    }
    return (flags, bools)
}

func writeJPEG(_ cgImage: CGImage, to url: URL, quality: CGFloat = 0.85) {
    let dir = url.deletingLastPathComponent()
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else {
        fail("Failed to create image destination at \(url.path)")
    }
    let opts: [CFString: Any] = [kCGImageDestinationLossyCompressionQuality: quality]
    CGImageDestinationAddImage(dest, cgImage, opts as CFDictionary)
    if !CGImageDestinationFinalize(dest) {
        fail("Failed to write JPEG to \(url.path)")
    }
}

func fileSizeMB(_ url: URL) -> Double {
    let attrs = try? FileManager.default.attributesOfItem(atPath: url.path)
    let bytes = (attrs?[.size] as? NSNumber)?.doubleValue ?? 0
    return bytes / (1024.0 * 1024.0)
}

// MARK: - Subcommands

func runProbe(inputPath: String) {
    let url = URL(fileURLWithPath: inputPath)
    guard FileManager.default.fileExists(atPath: url.path) else {
        fail("File not found: \(inputPath)")
    }
    let asset = AVURLAsset(url: url)
    let duration = CMTimeGetSeconds(asset.duration)
    let videoTracks = asset.tracks(withMediaType: .video)
    let audioTracks = asset.tracks(withMediaType: .audio)

    print("File:       \(inputPath)")
    print(String(format: "Size:       %.2f MB", fileSizeMB(url)))
    print(String(format: "Duration:   %.2fs (%@)", duration, formatTime(duration)))
    if let vt = videoTracks.first {
        let size = vt.naturalSize.applying(vt.preferredTransform)
        let w = abs(Int(size.width.rounded()))
        let h = abs(Int(size.height.rounded()))
        print("Resolution: \(w)x\(h)")
        print(String(format: "FPS:        %.2f", vt.nominalFrameRate))
        if let desc = vt.formatDescriptions.first {
            let cfDesc = desc as! CMFormatDescription
            let sub = CMFormatDescriptionGetMediaSubType(cfDesc)
            let bytes: [UInt8] = [
                UInt8((sub >> 24) & 0xFF),
                UInt8((sub >> 16) & 0xFF),
                UInt8((sub >> 8) & 0xFF),
                UInt8(sub & 0xFF),
            ]
            let fourCC = String(bytes: bytes, encoding: .ascii) ?? String(format: "0x%08x", sub)
            print("Codec:      \(fourCC)")
        }
    }
    print("Audio:      \(audioTracks.count) track(s)")
}

func runSheet(inputPath: String, args: [String]) {
    let (flags, _) = parseFlags(args)
    guard let outPath = flags["out"] else { fail("sheet requires --out <path.jpg>") }

    let url = URL(fileURLWithPath: inputPath)
    guard FileManager.default.fileExists(atPath: url.path) else {
        fail("File not found: \(inputPath)")
    }
    let asset = AVURLAsset(url: url)
    let duration = CMTimeGetSeconds(asset.duration)
    let start = flags["start"].map(parseTime) ?? 0.0
    let end = min(flags["end"].map(parseTime) ?? duration, duration)
    let interval = Double(flags["interval"] ?? "10") ?? 10.0
    let cols = max(1, Int(flags["cols"] ?? "5") ?? 5)
    let thumbW = max(80, Int(flags["thumb-width"] ?? "320") ?? 320)

    guard end > start, interval > 0 else {
        fail("Invalid range start=\(start) end=\(end) interval=\(interval)")
    }

    let gen = AVAssetImageGenerator(asset: asset)
    gen.appliesPreferredTrackTransform = true
    gen.requestedTimeToleranceBefore = CMTime(seconds: 0.15, preferredTimescale: 600)
    gen.requestedTimeToleranceAfter = CMTime(seconds: 0.15, preferredTimescale: 600)
    gen.maximumSize = CGSize(width: thumbW, height: thumbW)

    var times: [Double] = []
    var t = start
    while t <= end + 0.001 {
        times.append(min(t, max(0, duration - 0.05)))
        t += interval
    }

    var frames: [(Double, CGImage)] = []
    var lastError: Error? = nil
    for sec in times {
        let cm = CMTime(seconds: sec, preferredTimescale: 600)
        do {
            let cg = try gen.copyCGImage(at: cm, actualTime: nil)
            frames.append((sec, cg))
        } catch {
            lastError = error
        }
    }
    guard let firstImg = frames.first?.1 else {
        fail("Could not extract any frames from \(inputPath): \(lastError?.localizedDescription ?? "unknown error")")
    }

    let cellW = firstImg.width
    let cellH = firstImg.height
    let pad = 6
    let rows = Int(ceil(Double(frames.count) / Double(cols)))
    let sheetW = cols * cellW + (cols + 1) * pad
    let sheetH = rows * cellH + (rows + 1) * pad

    let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: sheetW,
        pixelsHigh: sheetH,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    )!

    NSGraphicsContext.saveGraphicsState()
    let ctx = NSGraphicsContext(bitmapImageRep: rep)!
    NSGraphicsContext.current = ctx
    let cgCtx = ctx.cgContext

    // Background
    cgCtx.setFillColor(NSColor(white: 0.08, alpha: 1.0).cgColor)
    cgCtx.fill(CGRect(x: 0, y: 0, width: sheetW, height: sheetH))

    let font = NSFont.monospacedSystemFont(ofSize: max(12, CGFloat(cellW) * 0.048), weight: .bold)
    let textAttrs: [NSAttributedString.Key: Any] = [
        .font: font,
        .foregroundColor: NSColor.white,
    ]

    for (idx, (sec, img)) in frames.enumerated() {
        let col = idx % cols
        let row = idx / cols
        let x = pad + col * (cellW + pad)
        // Flip Y for top-to-bottom row layout
        let y = sheetH - pad - (row + 1) * cellH - row * pad
        let rect = CGRect(x: x, y: y, width: cellW, height: cellH)
        cgCtx.draw(img, in: rect)

        let label = String(format: "%@ (%.1fs)", formatTime(sec), sec)
        let attrStr = NSAttributedString(string: label, attributes: textAttrs)
        let textSize = attrStr.size()
        let badgeRect = CGRect(
            x: CGFloat(x) + 4,
            y: CGFloat(y) + 4,
            width: textSize.width + 10,
            height: textSize.height + 4
        )
        cgCtx.setFillColor(NSColor(white: 0.0, alpha: 0.72).cgColor)
        cgCtx.fill(badgeRect)
        attrStr.draw(at: NSPoint(x: badgeRect.minX + 5, y: badgeRect.minY + 2))
    }

    NSGraphicsContext.restoreGraphicsState()

    guard let outCG = rep.cgImage else { fail("Failed to render contact sheet image") }
    let outURL = URL(fileURLWithPath: outPath)
    writeJPEG(outCG, to: outURL, quality: 0.84)
    print("Wrote contact sheet (\(frames.count) frames, \(sheetW)x\(sheetH)) -> \(outPath)")
}

func runFrame(inputPath: String, args: [String]) {
    let (flags, _) = parseFlags(args)
    guard let atStr = flags["at"] else { fail("frame requires --at <sec|MM:SS>") }
    guard let outPath = flags["out"] else { fail("frame requires --out <path.jpg>") }

    let sec = parseTime(atStr)
    let url = URL(fileURLWithPath: inputPath)
    guard FileManager.default.fileExists(atPath: url.path) else {
        fail("File not found: \(inputPath)")
    }
    let asset = AVURLAsset(url: url)
    let gen = AVAssetImageGenerator(asset: asset)
    gen.appliesPreferredTrackTransform = true
    gen.requestedTimeToleranceBefore = .zero
    gen.requestedTimeToleranceAfter = .zero
    if let wStr = flags["width"], let w = Int(wStr), w > 0 {
        gen.maximumSize = CGSize(width: w, height: w)
    }

    let cm = CMTime(seconds: sec, preferredTimescale: 600)
    do {
        let cg = try gen.copyCGImage(at: cm, actualTime: nil)
        writeJPEG(cg, to: URL(fileURLWithPath: outPath), quality: 0.92)
        print("Wrote frame at \(formatTime(sec)) (\(cg.width)x\(cg.height)) -> \(outPath)")
    } catch {
        fail("Could not extract frame at \(sec)s: \(error.localizedDescription)")
    }
}

func runTrim(inputPath: String, args: [String]) {
    let (flags, bools) = parseFlags(args)
    guard let startStr = flags["start"] else { fail("trim requires --start <sec|MM:SS>") }
    guard let endStr = flags["end"] else { fail("trim requires --end <sec|MM:SS>") }
    guard let outPath = flags["out"] else { fail("trim requires --out <path.mp4>") }

    let startSec = parseTime(startStr)
    let endSec = parseTime(endStr)
    let mute = bools.contains("mute")
    let presetKey = (flags["preset"] ?? "720p").lowercased()

    guard endSec > startSec else { fail("end (\(endSec)s) must be greater than start (\(startSec)s)") }

    let inURL = URL(fileURLWithPath: inputPath)
    guard FileManager.default.fileExists(atPath: inURL.path) else {
        fail("File not found: \(inputPath)")
    }

    let asset = AVURLAsset(url: inURL)
    let totalDuration = CMTimeGetSeconds(asset.duration)
    let clampedEnd = min(endSec, totalDuration)
    let range = CMTimeRange(
        start: CMTime(seconds: startSec, preferredTimescale: 600),
        duration: CMTime(seconds: clampedEnd - startSec, preferredTimescale: 600)
    )

    let composition = AVMutableComposition()
    guard let srcVideo = asset.tracks(withMediaType: .video).first,
          let dstVideo = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid)
    else {
        fail("Input file has no video track.")
    }

    do {
        try dstVideo.insertTimeRange(range, of: srcVideo, at: .zero)
        dstVideo.preferredTransform = srcVideo.preferredTransform
        if !mute, let srcAudio = asset.tracks(withMediaType: .audio).first,
           let dstAudio = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid)
        {
            try dstAudio.insertTimeRange(range, of: srcAudio, at: .zero)
        }
    } catch {
        fail("Failed to build composition: \(error.localizedDescription)")
    }

    let preset: String
    switch presetKey {
    case "1080p": preset = AVAssetExportPreset1920x1080
    case "720p": preset = AVAssetExportPreset1280x720
    case "medium": preset = AVAssetExportPresetMediumQuality
    case "passthrough": preset = AVAssetExportPresetPassthrough
    default: fail("Unknown --preset '\(presetKey)'. Use 720p, 1080p, medium, or passthrough.")
    }

    guard let exporter = AVAssetExportSession(asset: composition, presetName: preset) else {
        fail("Could not create AVAssetExportSession with preset \(preset)")
    }

    let outURL = URL(fileURLWithPath: outPath)
    let outDir = outURL.deletingLastPathComponent()
    try? FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
    if FileManager.default.fileExists(atPath: outURL.path) {
        try? FileManager.default.removeItem(at: outURL)
    }

    exporter.outputURL = outURL
    exporter.outputFileType = .mp4
    exporter.shouldOptimizeForNetworkUse = true

    let sema = DispatchSemaphore(value: 0)
    exporter.exportAsynchronously {
        sema.signal()
    }
    sema.wait()

    switch exporter.status {
    case .completed:
        let outDur = CMTimeGetSeconds(AVURLAsset(url: outURL).duration)
        print(String(
            format: "Exported clip %@ -> %@ (%.2fs, %.2f MB, audio: %@) -> %@",
            formatTime(startSec),
            formatTime(clampedEnd),
            outDur,
            fileSizeMB(outURL),
            mute ? "muted" : "included",
            outPath
        ))
    default:
        fail("Export failed (\(exporter.status.rawValue)): \(exporter.error?.localizedDescription ?? "unknown error")")
    }
}

// MARK: - Main

let argv = Array(CommandLine.arguments.dropFirst())
guard argv.count >= 1 else {
    printUsage()
    exit(1)
}

if argv[0] == "--help" || argv[0] == "-h" {
    printUsage()
    exit(0)
}

guard argv.count >= 2 else {
    printUsage()
    exit(1)
}

let cmd = argv[0]
let input = argv[1]
let rest = Array(argv.dropFirst(2))

switch cmd {
case "probe":
    runProbe(inputPath: input)
case "sheet":
    runSheet(inputPath: input, args: rest)
case "frame":
    runFrame(inputPath: input, args: rest)
case "trim":
    runTrim(inputPath: input, args: rest)
default:
    fail("Unknown command '\(cmd)'. Use probe, sheet, frame, or trim.")
}
