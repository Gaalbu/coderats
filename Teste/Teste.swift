import XCTest
final class Teste: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  var step = 0
  var turn = "a"
  func shot(_ name: String, _ app: XCUIApplication? = nil) {
    step += 1
    let dir = "/tmp/fotos/"
    let file = dir + turn + String(format: "%02d-", step) + name
    try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: file + ".png"))
    if let app { try? app.debugDescription.write(toFile: file + ".txt", atomically: true, encoding: .utf8) }
  }
  func tap(_ app: XCUIApplication, _ labels: [String], wait: TimeInterval = 6) -> Bool {
    let match = NSPredicate(format: "label IN %@ OR identifier IN %@", labels, labels)
    let end = Date().addingTimeInterval(wait)
    repeat {
      for query in [app.buttons, app.cells, app.staticTexts, app.otherElements] {
        let all = query.matching(match)
        for i in 0..<min(all.count, 4) {
          let e = all.element(boundBy: i)
          guard e.exists && e.isHittable else { continue }
          let inPage = app.webViews.descendants(matching: e.elementType).matching(match).allElementsBoundByIndex.contains { $0.frame == e.frame }
          if !inPage { e.tap(); return true }
        }
      }
      Thread.sleep(forTimeInterval: 0.5)
    } while Date() < end
    return false
  }
  func testInstalar() throws {
    continueAfterFailure = true
    let fm = FileManager.default
    let count = ["a", "b", "c"].filter { fm.fileExists(atPath: "/tmp/fotos/" + $0 + ".rodada") }.count
    turn = ["a", "b", "c"][min(count, 2)]
    fm.createFile(atPath: "/tmp/fotos/" + turn + ".rodada", contents: Data())
    safari.launch()
    Thread.sleep(forTimeInterval: 3)
    let key = String(repeating: "ab", count: 24)
    safari.open(URL(string: "http://localhost:4599/instalar#convite=" + key)!)
    XCTAssertTrue(safari.webViews.staticTexts["ACaí no seu celular"].waitForExistence(timeout: 60), "pagina")
    Thread.sleep(forTimeInterval: 3)
    shot("pagina", safari)
    let tip = safari.popovers.buttons["Fechar"]
    if tip.waitForExistence(timeout: 3) { tip.tap(); Thread.sleep(forTimeInterval: 2); shot("sem-dica", safari) }
    let share = ["Compartilhar", "ShareButton", "Share"]
    // Faz o que a página manda, sem atalho.
    let lines = safari.webViews.staticTexts.containing(NSPredicate(format: "label CONTAINS %@", "risquinhos"))
    let says27 = safari.webViews.staticTexts["3 risquinhos"].exists
    let real27 = ProcessInfo.processInfo.operatingSystemVersion.majorVersion >= 27
    print("PAGINA 3 risquinhos:", says27, lines.count, "iOS 27:", real27)
    XCTAssertEqual(says27, real27, "instrucao certa para a versao")
    if says27 {
      if !tap(safari, ["PageFormatMenuButton", "PageMenuButton", "Menu da Página", "Menu da página", "Page Menu"], wait: 3) {
        print("PAGINA botao sem nome conhecido, toque na posicao do print")
        safari.coordinate(withNormalizedOffset: CGVector(dx: 0.295, dy: 0.931)).tap()
      }
      Thread.sleep(forTimeInterval: 2)
      shot("menu", safari)
      XCTAssertTrue(tap(safari, share), "compartilhar")
    } else {
      XCTAssertTrue(tap(safari, ["MoreMenuButton", "Mais", "More"]), "menu")
      Thread.sleep(forTimeInterval: 2)
      shot("menu", safari)
      XCTAssertTrue(tap(safari, share), "compartilhar")
    }
    Thread.sleep(forTimeInterval: 3)
    shot("compartilhar", safari)
    let add = ["Adicionar à Tela de Início", "Adicionar à Tela de Início ", "Add to Home Screen"]
    var found = tap(safari, add, wait: 3)
    if !found && tap(safari, ["Ver Mais", "Ver mais", "View More"], wait: 2) {
      Thread.sleep(forTimeInterval: 1)
      shot("ver-mais", safari)
      found = tap(safari, add, wait: 3)
    }
    for _ in 0..<5 where !found {
      safari.swipeUp()
      Thread.sleep(forTimeInterval: 1)
      shot("rolar", safari)
      found = tap(safari, add, wait: 2)
    }
    XCTAssertTrue(found, "adicionar a tela")
    Thread.sleep(forTimeInterval: 4)
    shot("confirmar", safari)
    XCTAssertTrue(tap(safari, ["Adicionar", "Add"]), "adicionar")
    Thread.sleep(forTimeInterval: 5)
    shot("instalado", home)
    XCUIDevice.shared.press(.home)
    Thread.sleep(forTimeInterval: 2)
    let icon = home.icons.matching(identifier: "ACaí").firstMatch
    for _ in 0..<3 where !(icon.exists && icon.isHittable) { home.swipeLeft(); Thread.sleep(forTimeInterval: 1) }
    shot("icone", home)
    XCTAssertTrue(icon.exists, "icone")
    icon.tap()
    let front = XCUIApplication(bundleIdentifier: "com.apple.webapp")
    for pause in [15.0, 30.0, 45.0] { Thread.sleep(forTimeInterval: pause); shot("aberto", front) }
    XCUIDevice.shared.press(.home)
    Thread.sleep(forTimeInterval: 3)
    front.terminate()
    Thread.sleep(forTimeInterval: 3)
    shot("antes-reabrir", home)
    if icon.isHittable { icon.tap() }
    for pause in [15.0, 45.0] { Thread.sleep(forTimeInterval: pause); shot("reaberto", front) }
    let seen = front.staticTexts.containing(NSPredicate(format: "label CONTAINS %@", "convite")).firstMatch.exists
    XCTAssertTrue(seen, "convite no app")
  }
}
