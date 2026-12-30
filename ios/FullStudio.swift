import SwiftUI
import WebKit
import Network
import UIKit

// Keep the editor alive when the native HDR editor opens.
struct FullStudio: View {
    @State private var quick = false
    @State private var error: String?
    @State private var session = UUID()
    var body: some View {
        VStack(spacing: 0) {
            if let error {
                Spacer()
                Text(error).multilineTextAlignment(.center).padding()
                Button("Retry") { self.error = nil; session = UUID() }
                Spacer()
            } else {
                EmbeddedStudio(onError: { error = $0 }).id(session)
            }
            Button { quick = true } label: {
                Label("Quick edit & HDR", systemImage: "camera.filters")
                    .font(.footnote.weight(.medium)).frame(maxWidth: .infinity, minHeight: 38)
            }.foregroundStyle(.white).background(Color(white: 0.09))
        }
        .background(Color.black)
        .fullScreenCover(isPresented: $quick) { Studio() }
    }
}

// A loopback-only origin lets WebKit run the bundled workers and WebAssembly.
// Only the read-only editor resources are served. Photos never enter this server.
private final class Assets {
    private let queue = DispatchQueue(label: "lumin.bundled")
    private let path = UUID().uuidString
    private var listener: NWListener?
    private let types = ["html":"text/html; charset=utf-8", "js":"text/javascript; charset=utf-8",
                         "css":"text/css", "json":"application/json", "wasm":"application/wasm",
                         "png":"image/png", "jpg":"image/jpeg", "webmanifest":"application/manifest+json",
                         "txt":"text/plain", "bin":"application/octet-stream","data":"application/octet-stream",
                         "tflite":"application/octet-stream"]
    func start(_ ready: @escaping (URL?) -> Void) throws {
        let defaults = UserDefaults.standard
        let saved = defaults.integer(forKey: "editorPort")
        let port = NWEndpoint.Port(rawValue: UInt16(exactly: saved) ?? 0) ?? .any
        let parameters = NWParameters.tcp
        parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: port)
        parameters.allowLocalEndpointReuse = true
        let server = try NWListener(using: parameters)
        listener = server
        server.stateUpdateHandler = { [weak self] state in
            guard let self else { return }
            switch state {
            case .ready:
                guard let number = self.listener?.port?.rawValue else { ready(nil); return }
                defaults.set(Int(number), forKey: "editorPort")
                ready(URL(string: "http://127.0.0.1:\(number)/\(self.path)/"))
            case .failed: ready(nil)
            default: break
            }
        }
        server.newConnectionHandler = { [weak self] conn in
            guard let self else { conn.cancel(); return }
            conn.start(queue: self.queue)
            self.read(conn, Data())
            self.queue.asyncAfter(deadline: .now() + 30) { conn.cancel() }
        }
        server.start(queue: queue)
    }
    deinit { listener?.cancel() }

    private func read(_ conn: NWConnection, _ data: Data) {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 16384) { [weak self] chunk, _, done, error in
            guard let self, let chunk, error == nil else { conn.cancel(); return }
            let bytes = data + chunk
            guard bytes.count <= 32768 else { conn.cancel(); return }
            guard bytes.range(of: Data("\r\n\r\n".utf8)) != nil else {
                if done { conn.cancel() } else { self.read(conn, bytes) }
                return
            }
            let request = String(decoding: bytes, as: UTF8.self).components(separatedBy: "\r\n")
            let fields = request[0].components(separatedBy: " ")
            guard fields.count == 3, fields[0] == "GET",
                  let port = self.listener?.port?.rawValue,
                  request.contains(where: { $0.lowercased() == "host: 127.0.0.1:\(port)" }),
                  let root = Bundle.main.resourceURL?.appendingPathComponent("docs") else {
                conn.cancel(); return
            }
            let prefix = "/\(self.path)/"
            let name = fields[1].components(separatedBy: "?")[0]
            var body = Data(), status = "404 Not Found", mime = "text/plain"
            if name.hasPrefix(prefix) {
                let subpath = String(name.dropFirst(prefix.count))
                let file = root.appendingPathComponent(subpath.isEmpty ? "index.html" : subpath).standardizedFileURL
                if file.path.hasPrefix(root.path + "/"), let type = self.types[file.pathExtension],
                   let bytes = try? Data(contentsOf: file, options: .mappedIfSafe) {
                    status = "200 OK"; body = bytes; mime = type
                }
            }
            let head = "HTTP/1.1 \(status)\r\nContent-Type: \(mime)\r\nContent-Length: \(body.count)\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n"
            conn.send(content: Data(head.utf8) + body, completion: .contentProcessed { _ in conn.cancel() })
        }
    }
}

private struct EmbeddedStudio: UIViewRepresentable {
    let onError: (String) -> Void
    func makeCoordinator() -> Coordinator { Coordinator(onError) }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        let view = WKWebView(frame: .zero, configuration: config)
        let delegate = context.coordinator
        delegate.view = view
        view.navigationDelegate = delegate
        view.uiDelegate = delegate
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.bounces = false
        view.isOpaque = false
        view.backgroundColor = .black
        delegate.start()
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {}

    @MainActor final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
        weak var view: WKWebView?
        let assets = Assets()
        let error: (String) -> Void
        private var home: URL?
        private var files: [ObjectIdentifier: URL] = [:]
        init(_ onError: @escaping (String) -> Void) { error = onError }
        func start() {
            do {
                try assets.start { [weak self] url in
                    DispatchQueue.main.async {
                        guard let self else { return }
                        guard let url else { self.error("Could not open the offline editor. Quick edit is available."); return }
                        self.home = url
                        self.view?.load(URLRequest(url: url))
                    }
                }
            } catch { DispatchQueue.main.async { self.error(error.localizedDescription) } }
        }
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError err: Error) {
            if (err as NSError).code != NSURLErrorCancelled { error(err.localizedDescription) }
        }
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            error("The editor closed because of a system interruption. Reopen your last saved project.")
        }
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url else { decisionHandler(.cancel); return }
            if url.scheme == "blob" && action.shouldPerformDownload { decisionHandler(.download); return }
            if url.host == "127.0.0.1", url.port == home?.port { decisionHandler(.allow); return }
            if action.navigationType == .linkActivated && url.scheme == "https" { UIApplication.shared.open(url) }
            decisionHandler(.cancel)
        }
        func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
            download.delegate = self
        }
        func download(_ download: WKDownload, decideDestinationUsing response: URLResponse,
                      suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
            let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            do {
                try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
                let file = dir.appendingPathComponent((suggestedFilename as NSString).lastPathComponent)
                guard file.standardizedFileURL.path.hasPrefix(dir.path + "/") else { completionHandler(nil); return }
                files[ObjectIdentifier(download)] = file
                completionHandler(file)
            } catch { completionHandler(nil) }
        }
        private var presenter: UIViewController? {
            var top = view?.window?.rootViewController
            while let next = top?.presentedViewController { top = next }
            return top
        }
        func downloadDidFinish(_ download: WKDownload) {
            guard let file = files.removeValue(forKey: ObjectIdentifier(download)) else { return }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.completionWithItemsHandler = { _,_,_,_ in try? FileManager.default.removeItem(at: file.deletingLastPathComponent()) }
            presenter?.present(sheet, animated: true)
        }
        func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
            if let url = files.removeValue(forKey: ObjectIdentifier(download)) {
                try? FileManager.default.removeItem(at: url.deletingLastPathComponent())
            }
            let alert = UIAlertController(title: "Export failed", message: error.localizedDescription, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default))
            presenter?.present(alert, animated: true)
        }
        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            guard let top = presenter else { completionHandler(false); return }
            let alert = UIAlertController(title: "Lumin", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
            alert.addAction(UIAlertAction(title: "Continue", style: .default) { _ in completionHandler(true) })
            top.present(alert, animated: true)
        }
    }
}
