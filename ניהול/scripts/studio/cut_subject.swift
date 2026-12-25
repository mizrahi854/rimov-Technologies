import Vision
import CoreImage
import AppKit
let src = URL(fileURLWithPath: CommandLine.arguments[1])
let h = VNImageRequestHandler(url: src)
let r = VNGenerateForegroundInstanceMaskRequest()
try h.perform([r])
let o = r.results!.first!
let m = try o.generateScaledMaskForImage(forInstances: o.allInstances, from: h)
let ci = CIImage(cvPixelBuffer: m)
let c = CIContext()
try c.writePNGRepresentation(of: ci, to: URL(fileURLWithPath: CommandLine.arguments[2]), format: .L8, colorSpace: CGColorSpace(name: CGColorSpace.linearGray)!)
print(o.allInstances.count, ci.extent)
