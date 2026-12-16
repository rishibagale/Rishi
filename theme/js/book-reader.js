(function () {
  var EYEBROW_MAP = {
    "00-preface.html": "PRELUDE",
    "index.html": "PRELUDE",
    "01-foundations.html": "CHAPTER I",
    "02-cognition.html": "CHAPTER II",
    "03-society.html": "CHAPTER III",
    "04-curiosity.html": "CHAPTER IV",
    "05-perception.html": "CHAPTER V",
    "06-observer.html": "CHAPTER VI",
  };

  function resolvePageName() {
    var parts = window.location.pathname.split("/");
    var last = parts[parts.length - 1];
    return last || "index.html";
  }

  function injectChapterEyebrow() {
    var main = document.querySelector("#mdbook-content main");
    if (!main) return;
    var h1 = main.querySelector("h1");
    if (!h1) return;

    var name = resolvePageName();
    var label = EYEBROW_MAP[name];
    if (label && !main.querySelector(".book-chapter-eyebrow")) {
      var eyebrow = document.createElement("p");
      eyebrow.className = "book-chapter-eyebrow";
      eyebrow.textContent = label;
      h1.parentNode.insertBefore(eyebrow, h1);
    }

    // Apply subtle editorial drop cap on the first prose paragraph with >= 80 chars
    var paragraphs = main.querySelectorAll("p");
    for (var i = 0; i < paragraphs.length; i++) {
      var p = paragraphs[i];
      if (p.classList.contains("book-chapter-eyebrow")) continue;
      var text = (p.textContent || "").trim();
      if (text.length >= 80 && !p.querySelector("em:only-child")) {
        p.classList.add("book-dropcap");
        break;
      }
    }
  }

  function enhanceHeaderAndSidebar() {
    var rightButtons = document.querySelector("#mdbook-menu-bar .right-buttons");
    if (rightButtons && !document.getElementById("book-cover-btn")) {
      var modeBtn = document.createElement("button");
      modeBtn.id = "book-study-mode-btn";
      modeBtn.type = "button";
      modeBtn.className = "book-bar-pill";
      modeBtn.title = "Switch between Paper and Night Study";
      var syncModeLabel = function () {
        var isDark =
          document.documentElement.classList.contains("coal") ||
          document.documentElement.classList.contains("navy") ||
          document.documentElement.classList.contains("ayu");
        modeBtn.textContent = isDark ? "Paper" : "Study";
      };
      syncModeLabel();
      modeBtn.addEventListener("click", function () {
        var isDark =
          document.documentElement.classList.contains("coal") ||
          document.documentElement.classList.contains("navy") ||
          document.documentElement.classList.contains("ayu");
        var targetId = isDark ? "mdbook-theme-light" : "mdbook-theme-coal";
        var targetBtn = document.getElementById(targetId);
        if (targetBtn) targetBtn.click();
        window.setTimeout(syncModeLabel, 0);
      });
      rightButtons.appendChild(modeBtn);

      var coverBtn = document.createElement("button");
      coverBtn.id = "book-cover-btn";
      coverBtn.type = "button";
      coverBtn.className = "book-bar-pill";
      coverBtn.textContent = "Cover";
      coverBtn.title = "View 3D Hardcover";
      coverBtn.addEventListener("click", function () {
        window.dispatchEvent(new CustomEvent("book:show-cover"));
      });
      rightButtons.appendChild(coverBtn);
    }

    // Label bottom spread navigation links with text
    var prev = document.querySelector(".nav-wrapper .mobile-nav-chapters.previous");
    if (prev && !prev.querySelector(".book-nav-text")) {
      var prevSpan = document.createElement("span");
      prevSpan.className = "book-nav-text";
      prevSpan.textContent = "Previous";
      prev.appendChild(prevSpan);
    }
    var next = document.querySelector(".nav-wrapper .mobile-nav-chapters.next");
    if (next && !next.querySelector(".book-nav-text")) {
      var nextSpan = document.createElement("span");
      nextSpan.className = "book-nav-text";
      nextSpan.textContent = "Next";
      next.insertBefore(nextSpan, next.firstChild);
    }

    // Sidebar heading + discreet colophon
    var scrollbox = document.querySelector("#mdbook-sidebar .sidebar-scrollbox");
    if (scrollbox && !scrollbox.querySelector(".book-sidebar-heading")) {
      var heading = document.createElement("p");
      heading.className = "book-sidebar-heading";
      heading.textContent = "Table of Contents";
      scrollbox.insertBefore(heading, scrollbox.firstChild);

      var colophon = document.createElement("div");
      colophon.className = "book-sidebar-colophon";
      var coverLink = document.createElement("button");
      coverLink.type = "button";
      coverLink.textContent = "← 3D Hardcover Edition";
      coverLink.addEventListener("click", function () {
        window.dispatchEvent(new CustomEvent("book:show-cover"));
      });
      var repoLink = document.createElement("a");
      repoLink.href = "https://github.com/rishibagale/Rishi";
      repoLink.target = "_blank";
      repoLink.rel = "noopener noreferrer";
      repoLink.textContent = "Source & Version Log (GitHub)";
      colophon.appendChild(coverLink);
      colophon.appendChild(repoLink);
      scrollbox.appendChild(colophon);
    }
  }

  function setupProgressBar() {
    if (document.getElementById("book-progress-bar")) return;
    var bar = document.createElement("div");
    bar.id = "book-progress-bar";
    document.body.appendChild(bar);

    var update = function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
      bar.style.width = pct.toFixed(2) + "%";
    };
    window.addEventListener("scroll", update, { passive: true });
    update();
  }

  function init() {
    injectChapterEyebrow();
    enhanceHeaderAndSidebar();
    setupProgressBar();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
