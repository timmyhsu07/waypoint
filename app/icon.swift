// M11: draws Waypoint.app's icon, 1024 px, in the Orbital colors (frontend/src/theme.css): a dark rounded square
// with a city grid, a 90-degree route in amber and a green waypoint at its end. Usage: icon-tool <out.png>
// (app/build.sh builds and runs it, then scales the PNG into the .icns).

import AppKit

func color(_ hex: UInt32) -> NSColor {
    NSColor(
        srgbRed: CGFloat((hex >> 16) & 0xff) / 255, green: CGFloat((hex >> 8) & 0xff) / 255,
        blue: CGFloat(hex & 0xff) / 255, alpha: 1)
}

let size = 1024
let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4,
    hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)

// The macOS icon grid: an 824 px rounded square centered in 1024.
let body = NSRect(x: 100, y: 100, width: 824, height: 824)
let square = NSBezierPath(roundedRect: body, xRadius: 185, yRadius: 185)
color(0x0a0a0a).setFill()
square.fill()
NSGraphicsContext.current?.saveGraphicsState()
square.addClip()

// The city grid: eight blocks a side.
let grid = NSBezierPath()
grid.lineWidth = 4
for i in 1..<8 {
    let at = 100 + CGFloat(i) * 103
    grid.move(to: NSPoint(x: at, y: 100))
    grid.line(to: NSPoint(x: at, y: 924))
    grid.move(to: NSPoint(x: 100, y: at))
    grid.line(to: NSPoint(x: 924, y: at))
}
color(0x3a3020).setStroke()
grid.stroke()

// The route: along the grid, two 90-degree turns.
let route = NSBezierPath()
route.lineWidth = 40
route.lineCapStyle = .square
route.lineJoinStyle = .miter
route.move(to: NSPoint(x: 203, y: 306))
route.line(to: NSPoint(x: 512, y: 306))
route.line(to: NSPoint(x: 512, y: 615))
route.line(to: NSPoint(x: 718, y: 615))
color(0xf0b32a).setStroke()
route.stroke()
color(0xf0b32a).setFill()
NSBezierPath(rect: NSRect(x: 168, y: 271, width: 70, height: 70)).fill()

// The waypoint: a diamond where the route ends.
let mark = NSPoint(x: 718, y: 615)
let r: CGFloat = 78
let diamond = NSBezierPath()
diamond.move(to: NSPoint(x: mark.x, y: mark.y + r))
diamond.line(to: NSPoint(x: mark.x + r, y: mark.y))
diamond.line(to: NSPoint(x: mark.x, y: mark.y - r))
diamond.line(to: NSPoint(x: mark.x - r, y: mark.y))
diamond.close()
color(0x47ffa9).setFill()
diamond.fill()
NSGraphicsContext.current?.restoreGraphicsState()

// A thin rim, like the UI's panel borders.
square.lineWidth = 10
color(0x3a3020).setStroke()
square.stroke()
NSGraphicsContext.restoreGraphicsState()

guard CommandLine.arguments.count == 2, let png = rep.representation(using: .png, properties: [:]) else {
    FileHandle.standardError.write("usage: icon-tool <out.png>\n".data(using: .utf8)!)
    exit(2)
}
try png.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
