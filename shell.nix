{ pkgs ? import <nixpkgs> {} }:
let
  browsers = pkgs.playwright-driver.browsers-chromium;
in
pkgs.mkShell {
  buildInputs = [
    pkgs.nodejs_22
    pkgs.playwright-driver
    browsers
  ];
  shellHook = ''
    export PLAYWRIGHT_BROWSERS_PATH=${browsers}
    export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
    export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH="$(echo ${browsers}/chromium-*/chrome-mac-arm64/Google\ Chrome\ for\ Testing.app/Contents/MacOS/Google\ Chrome\ for\ Testing)"
  '';
}
