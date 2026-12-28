;(function () {
  try {
    var stored = localStorage.getItem("theme")
    var theme = stored || "auto"
    var resolved = theme
    if (theme === "auto" || theme === "system") {
      resolved = window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
    }
    if (resolved !== "dark" && resolved !== "light") {
      resolved = "light"
    }
    document.documentElement.classList.add(resolved)
    document.documentElement.style.colorScheme = resolved
  } catch {
    // Ignore storage or matchMedia access errors
  }
})()
