// swift-tools-version:5.10
import PackageDescription

let package = Package(
    name: "PloverCore",
    platforms: [.iOS("18.0"), .macOS(.v14)],
    products: [.library(name: "PloverCore", targets: ["PloverCore"])],
    targets: [
        .target(name: "PloverCore"),
        .testTarget(name: "PloverCoreTests", dependencies: ["PloverCore"]),
    ]
)
