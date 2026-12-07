// K7: draws Waypoint.app's icon, 1024 px, in the Mono theme (frontend/src/theme.css): the W of the ASCII
// wordmark (frontend/src/control.ts LOGO) on the theme's black, █ cells in white and their ░ drop shadow in the
// theme's line gray, drawn as square cells. Usage: icon-tool <out.png> (app/build.sh builds and runs it, then
// scales the PNG into the .icns).

import AppKit

func color(_ hex: UInt32) -> NSColor {
    NSColor(
        srgbRed: CGFloat((hex >> 16) & 0xff) / 255, green: CGFloat((hex >> 8) & 0xff) / 255,
        blue: CGFloat(hex & 0xff) / 255, alpha: 1)
}

// Mono: --bg, --bright, --line-hi.
let background = color(0x0a0a0a)
let block = color(0xffffff)
let shade = color(0x3d3d3d)

// The wordmark's W, as its first six columns: █ is the letter, ░ its shadow one cell down and right.
let glyph = [
    "█   █ ",
    "█░  █░",
    "█░█ █░",
    "█░█░█░",
    "██ ██░",
    "█░░ █░",
    " ░   ░",
]

let size = 1024
let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4,
    hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)

// The macOS icon grid: an 824 px rounded square centered in 1024.
let body = NSRect(x: 100, y: 100, width: 824, height: 824)
let square = NSBezierPath(roundedRect: body, xRadius: 185, yRadius: 185)
background.setFill()
square.fill()

// Square cells, the glyph's 7 rows about 520 px tall, the letter (not its shadow) centered.
let rows = CGFloat(glyph.count)
let cell = (520 / rows).rounded(.down)
let left = 512 - 5 * cell / 2
let top = 512 + rows * cell / 2
for (r, line) in glyph.enumerated() {
    for (c, char) in line.enumerated() {
        let box = NSRect(x: left + CGFloat(c) * cell, y: top - CGFloat(r + 1) * cell, width: cell, height: cell)
        if char == "█" {
            block.setFill()
            NSBezierPath(rect: box).fill()
        } else if char == "░" {
            // Light shade: a checker of quarter-cell dots, as the font draws ░.
            shade.setFill()
            let dot = cell / 4
            for i in 0..<4 {
                for j in 0..<4 where (i + j) % 2 == 0 {
                    NSBezierPath(
                        rect: NSRect(
                            x: box.minX + CGFloat(j) * dot, y: box.minY + CGFloat(i) * dot, width: dot, height: dot)
                    ).fill()
                }
            }
        }
    }
}

// A thin rim, like the UI's panel borders.
square.lineWidth = 10
shade.setStroke()
square.stroke()
NSGraphicsContext.restoreGraphicsState()

guard CommandLine.arguments.count == 2, let png = rep.representation(using: .png, properties: [:]) else {
    FileHandle.standardError.write("usage: icon-tool <out.png>\n".data(using: .utf8)!)
    exit(2)
}
try png.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
