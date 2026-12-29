import SwiftUI
import PhotosUI
import CoreImage
import CoreImage.CIFilterBuiltins
import Metal
import Photos
import JavaScriptCore
import Vision
import UniformTypeIdentifiers

@main
struct LuminApp: App {
    var body: some Scene {
        WindowGroup { Studio().preferredColorScheme(.dark) }
    }
}

private struct Grade: Equatable, Sendable, Codable {
    var intensity = 1.0
    var exposure = 0.0
    var contrast = 0.0
    var saturation = 0.0
    var warmth = 0.0
    var highlights = 0.0
    var shadows = 0.0
    var vignette = 0.0
}

private enum Knob: String, CaseIterable, Identifiable {
    case intensity = "Auto", exposure = "Exposure", contrast = "Contrast"
    case highlights = "Highlights", shadows = "Shadows", saturation = "Color"
    case warmth = "Warmth", vignette = "Vignette"
    var id: String { rawValue }
    var range: ClosedRange<Double> {
        switch self {
        case .exposure: return -2...2
        case .intensity, .highlights, .shadows, .vignette: return 0...1
        default: return -1...1
        }
    }
    var key: WritableKeyPath<Grade, Double> {
        switch self {
        case .intensity: return \.intensity
        case .exposure: return \.exposure
        case .contrast: return \.contrast
        case .highlights: return \.highlights
        case .shadows: return \.shadows
        case .saturation: return \.saturation
        case .warmth: return \.warmth
        case .vignette: return \.vignette
        }
    }
}

private enum PhotoError: LocalizedError {
    case unreadable, render
    var errorDescription: String? {
        switch self {
        case .unreadable: return "This image could not be opened. Try another photo."
        case .render: return "This image could not be rendered. Try a smaller photo."
        }
    }
}

private enum Output: String, CaseIterable {
    case jpeg = "JPEG · sRGB", png = "16-bit PNG · Display P3", hdr = "10-bit HEIF · HDR PQ"
}

private actor Developer {
    private let context: CIContext
    private let space = CGColorSpace(name: CGColorSpace.sRGB)!
    private let p3 = CGColorSpace(name: CGColorSpace.displayP3)!
    private var full: CIImage?
    private var originalData: Data?
    private var originalRaw = false
    private var suggestion = [Double](repeating: 0, count: 4)
    private var face: CGRect?
    private var tasteKey = ""
    private var pipeline: JSContext?
    private var referenceEV = 0.0
    private var small: CIImage?
    private var fixed: CIImage?
    private var tint = [Double](repeating: 0, count: 3)

    init() {
        let options: [CIContextOption: Any] = [.workingFormat: NSNumber(value: CIFormat.RGBAh.rawValue), .cacheIntermediates: false]
        if let device = MTLCreateSystemDefaultDevice() {
            context = CIContext(mtlDevice: device, options: options)
        } else {
            context = CIContext(options: options)
        }
    }
    private func decode(_ data: Data, raw: Bool, hdr: Bool = false) throws -> CIImage {
        let sensor = raw ? CIRAWFilter(imageData: data, identifierHint: nil)?.outputImage : nil
        guard let image = sensor ?? CIImage(data: data, options: [.applyOrientationProperty: true, .expandToHDR: hdr]),
              !image.extent.isEmpty, !image.extent.isInfinite else { throw PhotoError.unreadable }
        return image.transformed(by: CGAffineTransform(translationX: -image.extent.minX, y: -image.extent.minY))
    }
    // Run the same small correction network as the web editor. All code
    // comes from signed bundle resources. Nothing is loaded from the web.
    private func analyze(_ image: CIImage) {
        let dim = 48
        let sample = image.transformed(by: CGAffineTransform(scaleX: CGFloat(dim)/image.extent.width, y: CGFloat(dim)/image.extent.height))
        var bytes = [UInt8](repeating: 0, count: dim * dim * 4)
        bytes.withUnsafeMutableBytes { pointer in
            context.render(sample, toBitmap: pointer.baseAddress!, rowBytes: dim * 4,
                           bounds: CGRect(x: 0, y: 0, width: dim, height: dim), format: .RGBA8, colorSpace: space)
        }
        if pipeline == nil {
            let js = JSContext()
            js?.evaluateScript("const lum=(r,g,b)=>.299*r+.587*g+.114*b, clamp=(x,l,h)=>Math.max(l,Math.min(x,h));")
            for file in ["network","vision"] {
                if let url = Bundle.main.url(forResource: file, withExtension: "js"),
                   let code = try? String(contentsOf: url, encoding: .utf8) { js?.evaluateScript(code) }
            }
            pipeline = js
        }
        suggestion = [0,0,0,0]
        if let output = pipeline?.objectForKeyedSubscript("inferPhoto")?.call(withArguments: [["data": bytes]])?.toArray() as? [Double],
           output.count == 4, output.allSatisfy({ $0.isFinite }) { suggestion = output }
        let request = VNDetectFaceRectanglesRequest()
        try? VNImageRequestHandler(ciImage: image).perform([request])
        face = request.results?.map { $0.boundingBox }.max { $0.width < $1.width }
        let mean = stride(from: 0, to: bytes.count, by: 4).reduce(0) { $0 + Int(bytes[$1+1]) } / (dim*dim)
        tasteKey = "lumin.native." + (face == nil ? "scene" : "portrait") + (mean < 78 ? ".night" : mean > 166 ? ".bright" : ".day")
    }

    func learned() -> Grade {
        guard let saved = UserDefaults.standard.data(forKey: tasteKey),
              let g = try? JSONDecoder().decode(Grade.self, from: saved) else { return Grade() }
        return g
    }

    func remember(_ grade: Grade?) throws {
        if let grade { UserDefaults.standard.set(try JSONEncoder().encode(grade), forKey: tasteKey) }
        else { UserDefaults.standard.removeObject(forKey: tasteKey) }
    }

    private func auto(_ input: CIImage) -> CIImage {
        var photo = input
        for filter in input.autoAdjustmentFilters() {
            filter.setValue(photo, forKey: kCIInputImageKey)
            if let result = filter.outputImage { photo = result }
        }
        photo = photo.applyingFilter("CIExposureAdjust", parameters: [kCIInputEVKey: suggestion[0] * 0.48])
            .applyingFilter("CIColorControls", parameters: [kCIInputContrastKey: 1 + suggestion[1] * 0.25, kCIInputSaturationKey: 1 + suggestion[2] * 0.22])
            .applyingFilter("CITemperatureAndTint", parameters: ["inputNeutral": CIVector(x: 6500, y: 0), "inputTargetNeutral": CIVector(x: CGFloat(6500 - suggestion[3] * 950), y: 0)])
        if let face {
            let rect = input.extent
            let radius = max(1, face.width * rect.width)
            let center = CIVector(x: rect.minX + face.midX * rect.width, y: rect.minY + face.midY * rect.height)
            if let mask = CIFilter(name: "CIRadialGradient", parameters: ["inputCenter": center, "inputRadius0": radius * 0.3, "inputRadius1": radius * 1.15, "inputColor0": CIColor(red: 0.4, green: 0.4, blue: 0.4), "inputColor1": CIColor.black])?.outputImage {
                let natural = input.applyingFilter("CIExposureAdjust", parameters: [kCIInputEVKey: 0.12])
                photo = natural.applyingFilter("CIBlendWithMask", parameters: [kCIInputBackgroundImageKey: photo, kCIInputMaskImageKey: mask])
            }
        }
        return photo.cropped(to: input.extent)
    }
    private func average(_ input: CIImage, centered: Bool = true) -> [Double] {
        let avg = input.applyingFilter("CIAreaAverage", parameters: [kCIInputExtentKey: CIVector(cgRect: input.extent)])
        var pixel = [UInt8](repeating: 0, count: 4)
        pixel.withUnsafeMutableBytes { buffer in
            context.render(avg, toBitmap: buffer.baseAddress!, rowBytes: 4,
                           bounds: CGRect(x: 0, y: 0, width: 1, height: 1), format: .RGBA8, colorSpace: space)
        }
        let mean = (Double(pixel[0]) + Double(pixel[1]) + Double(pixel[2])) / 3
        return pixel.prefix(3).map { Double($0) - (centered ? mean : 0) }
    }
    func open(_ data: Data, raw: Bool) throws -> UIImage {
        let image = try decode(data, raw: raw)
        let scale = min(1, 1350 / max(image.extent.width, image.extent.height))
        let draft = image.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
        let preview = try bitmap(draft)
        analyze(draft)
        originalData = data
        originalRaw = raw
        small = draft
        full = image
        fixed = auto(draft)
        clearReference()
        return preview
    }
    func reference(_ data: Data, raw: Bool) throws {
        guard let image = fixed else { throw PhotoError.unreadable }
        let reference = try decode(data, raw: raw)
        let target = average(reference)
        let current = average(image)
        let stats = average(reference, centered: false)
        let base = average(image, centered: false)
        referenceEV = max(-0.65, min(0.65, log2((stats[1]+12)/(base[1]+12))))
        tint = (0..<3).map { min(0.085, max(-0.085, (target[$0] - current[$0]) / 360)) }
    }
    func clearReference() { referenceEV = 0; tint = [0, 0, 0] }
    private func render(_ g: Grade, fullSize: Bool, hdr: Bool = false) throws -> CIImage {
        guard var original = fullSize ? full : small else { throw PhotoError.unreadable }
        if hdr, let data = originalData { original = try decode(data, raw: originalRaw, hdr: true) }
        let enhanced = fullSize ? auto(original) : (fixed ?? original)
        let tinted = enhanced.applyingFilter("CIExposureAdjust", parameters: [kCIInputEVKey: referenceEV]).applyingFilter("CIColorMatrix", parameters: [
            "inputBiasVector": CIVector(x: CGFloat(tint[0]), y: CGFloat(tint[1]), z: CGFloat(tint[2]), w: 0)
        ])
        var image = original.applyingFilter("CIDissolveTransition", parameters: [
            kCIInputTargetImageKey: tinted, kCIInputTimeKey: g.intensity
        ]).cropped(to: original.extent)
        image = image.applyingFilter("CIExposureAdjust", parameters: [kCIInputEVKey: g.exposure])
        if g.highlights > 0 || g.shadows > 0 {
            image = image.applyingFilter("CIHighlightShadowAdjust", parameters: [
                "inputHighlightAmount": 1 - g.highlights, "inputShadowAmount": g.shadows
            ])
        }
        image = image.applyingFilter("CIColorControls", parameters: [
            kCIInputContrastKey: 1 + g.contrast * 0.55, kCIInputSaturationKey: 1 + g.saturation
        ])
        image = image.applyingFilter("CITemperatureAndTint", parameters: [
            "inputNeutral": CIVector(x: 6500, y: 0),
            "inputTargetNeutral": CIVector(x: CGFloat(6500 - g.warmth * 2400), y: 0)
        ])
        if g.vignette > 0 {
            image = image.applyingFilter("CIVignette", parameters: [
                kCIInputIntensityKey: 1.6 * g.vignette, kCIInputRadiusKey: 1.5
            ])
        }
        return image.cropped(to: original.extent)
    }
    private func bitmap(_ image: CIImage) throws -> UIImage {
        guard let cg = context.createCGImage(image, from: image.extent.integral, format: .RGBA8, colorSpace: p3) else { throw PhotoError.render }
        return UIImage(cgImage: cg)
    }
    func preview(_ settings: Grade) throws -> UIImage {
        try Task.checkCancellation()
        return try bitmap(render(settings, fullSize: false))
    }
    func export(_ settings: Grade, format: Output) throws -> URL {
        let image = try render(settings, fullSize: true, hdr: format == .hdr)
        let url = FileManager.default.temporaryDirectory
            .appendingPathComponent("Lumin-" + UUID().uuidString)
            .appendingPathExtension(format == .hdr ? "heic" : format == .png ? "png" : "jpg")
        if format == .hdr {
            guard let pq = CGColorSpace(name: CGColorSpace.itur_2100_PQ) else { throw PhotoError.render }
            try context.writeHEIF10Representation(of: image, to: url, colorSpace: pq, options: [:])
        } else if format == .png {
            try context.writePNGRepresentation(of: image, to: url, format: .RGBA16, colorSpace: p3, options: [:])
        } else {
            try context.writeJPEGRepresentation(of: image, to: url, colorSpace: space, options: [:])
        }
        return url
    }
}

private struct SharePhoto: Identifiable {
    let id = UUID()
    let file: URL
}

private struct Activity: UIViewControllerRepresentable {
    let file: URL
    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: [file], applicationActivities: nil)
    }
    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}

private struct Studio: View {
    @State private var processor = Developer()
    @State private var photo: PhotosPickerItem?
    @State private var ref: PhotosPickerItem?
    @State private var original: UIImage?
    @State private var edited: UIImage?
    @State private var grade = Grade()
    @State private var selected = Knob.intensity
    @State private var working = false
    @State private var showOriginal = false
    @State private var matched = false
    @State private var update: Task<Void, Never>?
    @State private var share: SharePhoto?
    @State private var message: String?
    private let lime = Color(red: 0.78, green: 0.98, blue: 0.54)

    @MainActor private func refresh() {
        update?.cancel()
        let value = grade
        update = Task {
            do {
                await Task.yield()
                try Task.checkCancellation()
                let image = try await processor.preview(value)
                if !Task.isCancelled { edited = image }
            } catch {
                if !Task.isCancelled { message = error.localizedDescription }
            }
        }
    }
    @MainActor private func load(_ item: PhotosPickerItem, reference: Bool) async {
        working = true
        update?.cancel()
        defer { working = false }
        do {
            guard let data = try await item.loadTransferable(type: Data.self) else { throw PhotoError.unreadable }
            let raw = item.supportedContentTypes.contains { $0.conforms(to: .rawImage) }
            if reference {
                try await processor.reference(data, raw: raw)
                matched = true
            } else {
                original = try await processor.open(data, raw: raw)
                grade = await processor.learned()
                edited = nil
                matched = false
                showOriginal = false
            }
            refresh()
        } catch { message = error.localizedDescription }
    }
    @MainActor private func export(_ format: Output, save: Bool) {
        working = true
        Task {
            defer { working = false }
            do {
                let file = try await processor.export(grade, format: format)
                if save {
                    defer { try? FileManager.default.removeItem(at: file) }
                    let auth = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
                    guard auth == .authorized || auth == .limited else {
                        message = "Allow Add Photos in Settings or choose Share."; return
                    }
                    try await PHPhotoLibrary.shared().performChanges {
                        let request = PHAssetCreationRequest.forAsset()
                        request.addResource(with: .photo, fileURL: file, options: nil)
                    }
                    message = "Saved to Photos."
                } else { share = SharePhoto(file: file) }
            }
            catch { message = error.localizedDescription }
        }
    }
    var body: some View {
        VStack(spacing: 12) {
            HStack(spacing: 18) {
                Text("Lumin").font(.title2.bold())
                Spacer()
                PhotosPicker(selection: $photo, matching: .images, preferredItemEncoding: .current) {
                    Label("Open", systemImage: "photo.badge.plus")
                }
                Menu {
                    Menu("Save to Photos") {
                        ForEach(Output.allCases, id: \.self) { output in Button(output.rawValue) { export(output, save: true) } }
                    }
                    Menu("Share") {
                        ForEach(Output.allCases, id: \.self) { output in Button(output.rawValue) { export(output, save: false) } }
                    }
                    Button("Learn settings for similar scenes") {
                        Task {
                            do { try await processor.remember(grade); message = "Saved on this iPhone for similar lighting and subject type." }
                            catch { message = error.localizedDescription }
                        }
                    }
                    Button("Forget these settings") { Task { try? await processor.remember(nil) } }
                } label: {
                    Image(systemName: "square.and.arrow.up").font(.title3)
                }.accessibilityLabel("Export").disabled(edited == nil)
            }.padding(.horizontal)
            ZStack {
                Color.black
                if let image = (showOriginal ? original : edited) ?? original {
                    Image(uiImage: image).resizable().scaledToFit()
                } else {
                    PhotosPicker(selection: $photo, matching: .images, preferredItemEncoding: .current) {
                        Label("Choose a photo", systemImage: "photo").padding()
                    }
                }
                if working { ProgressView().padding().background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 12)) }
            }.frame(maxWidth: .infinity, maxHeight: .infinity)
            if original != nil {
                HStack {
                    Button(showOriginal ? "Edited" : "Original") { showOriginal.toggle() }
                    Spacer()
                    PhotosPicker(selection: $ref, matching: .images, preferredItemEncoding: .current) {
                        Text(matched ? "Rematch" : "Reference")
                    }
                    Spacer()
                    Button("Reset") {
                        grade = Grade()
                        matched = false
                        showOriginal = false
                        Task { await processor.clearReference(); refresh() }
                    }
                }.font(.subheadline).padding(.horizontal)
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack {
                        ForEach(Knob.allCases) { choice in
                            Button(choice.rawValue) { selected = choice }
                                .font(.subheadline.weight(.medium)).padding(.horizontal, 14).padding(.vertical, 10)
                                .background(choice == selected ? lime : Color.white.opacity(0.1), in: Capsule())
                                .foregroundStyle(choice == selected ? Color.black : Color.white)
                        }
                    }.padding(.horizontal)
                }
                HStack {
                    Slider(value: Binding(get: { grade[keyPath: selected.key] }, set: {
                        grade[keyPath: selected.key] = $0
                        showOriginal = false
                    }), in: selected.range)
                    Text(grade[keyPath: selected.key], format: .number.precision(.fractionLength(2)))
                        .monospacedDigit().frame(width: 62)
                }.padding(.horizontal)
            }
            Link("Open the full Lumin studio", destination: URL(string: "https://aimens-archive.github.io/lumin/?v=12")!)
                .font(.footnote).padding(.bottom, 6)
        }
        .tint(lime).disabled(working)
        .onChange(of: photo) { _, item in
            if let item { Task { await load(item, reference: false); photo = nil } }
        }
        .onChange(of: ref) { _, item in
            if let item { Task { await load(item, reference: true); ref = nil } }
        }
        .onChange(of: grade) { _, _ in if !working { refresh() } }
        .sheet(item: $share) { entry in
            Activity(file: entry.file).onDisappear { try? FileManager.default.removeItem(at: entry.file) }
        }
        .alert("Lumin", isPresented: Binding(get: { message != nil }, set: { if !$0 { message = nil } })) {
            Button("OK") { message = nil }
        } message: { Text(message ?? "") }
    }
}
