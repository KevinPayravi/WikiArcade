const TAG_LABELS = {
  wikirace: "WikiRace",
  "wikigamejam-nyc-2025": "NYC '25",
  "wikigamejam-sf-2026": "SF '26",
};

class ViewManager {
  constructor() {
    this.currentView = "grid";
    this.views = {
      tabs: document.getElementById("viewTabs"),
      marquee: document.getElementById("gridMarquee"),
      grid: document.getElementById("gridView"),
      scroll: document.getElementById("scrollView"),
      arcade: document.getElementById("arcadeCabinet"),
    };

    this.setupTabs();
    this.showView("grid");
  }

  setupTabs() {
    if (!this.views.tabs) return;

    this.views.tabs.addEventListener("click", (e) => {
      const tab = e.target.closest(".view-tab");
      if (!tab) return;
      this.showView(tab.dataset.view);
    });
  }

  showView(viewName) {
    if (!["grid", "scroll", "arcade"].includes(viewName)) return;
    if (this.currentView === viewName) return;

    if (this.currentView === "grid") this.gridScrollY = window.scrollY;
    this.currentView = viewName;

    const isArcade = viewName === "arcade";
    // Header stays visible in all views
    if (this.views.marquee) this.views.marquee.style.display = "block";
    this.views.grid.style.display = viewName === "grid" ? "block" : "none";
    this.views.scroll.style.display = viewName === "scroll" ? "block" : "none";
    this.views.arcade.style.display = isArcade ? "flex" : "none";
    document.body.style.overflow = isArcade ? "hidden" : "auto";
    document.body.classList.toggle("arcade-mode", isArcade);
    document.body.classList.toggle("scroll-mode", viewName === "scroll");

    window.wikiGamesArcade?.ensureViewBuilt(viewName);

    if (isArcade) {
      requestAnimationFrame(() =>
        window.wikiGamesArcade?.positionArcadeCards(),
      );
    } else {
      window.scrollTo(0, viewName === "grid" ? this.gridScrollY : 0);
    }

    // Update tab highlights
    if (!this.tabElements) {
      this.tabElements = this.views.tabs?.querySelectorAll(".view-tab");
    }
    this.tabElements?.forEach((tab) => {
      const isActive = tab.dataset.view === viewName;
      tab.classList.toggle("view-tab-active", isActive);
      tab.setAttribute("aria-pressed", isActive);
    });
  }
}

class WikiGamesArcade {
  constructor() {
    this.games = [];
    this.selectedIndex = 0;
    this.credits = 3;
    this.isPowered = true;
    this.resizeTimer = null;

    this.getElements();
    this.updateButtons();
    this.updateCredits();
    this.setupFilters();
    this.loadGames();
  }

  getElements() {
    this.gameCards = document.getElementById("gameCards");
    this.gamesGrid = document.getElementById("gamesGrid");
    this.gameList = document.getElementById("gameList");
    this.previewFrame = document.getElementById("previewFrame");
    this.selectionLayout = document.getElementById("selectionLayout");
    this.scrollMessage = document.getElementById("scrollMessage");
    this.scrollStatus = document.getElementById("scrollStatus");
    this.gamePosition = document.getElementById("gamePosition");
    this.gameCount = document.getElementById("gameCount");
    this.clearFilters = document.getElementById("clearFilters");
    this.selectedGameTitle = document.getElementById("selectedGameTitle");
    this.gameDescription = document.getElementById("gameDescription");
    this.scrollGameAuthor = document.getElementById("scrollGameAuthor");
    this.gameStatus = document.getElementById("gameStatus");
    this.navUp = document.getElementById("navUp");
    this.navDown = document.getElementById("navDown");
    this.arcadeLeft = document.getElementById("arcadeLeft");
    this.arcadeRight = document.getElementById("arcadeRight");
    this.arcadePlay = document.getElementById("arcadePlay");
    this.arcadePosition = document.getElementById("arcadePosition");
    this.arcadeStatus = document.getElementById("arcadeStatus");
    this.powerButton = document.getElementById("powerButton");
    this.coinSlot = document.getElementById("coinSlot");
    this.creditsDisplay = document.querySelector(".credits-display");
    this.insertCoinOverlay = document.getElementById("insertCoinOverlay");
    this.filterControls = document.getElementById("filterControls");
    this.arcadeView = document.getElementById("arcadeCabinet");
    this.cabinet = document.querySelector(".arcade-cabinet");
  }

  async loadGames() {
    try {
      const response = await fetch("games.json");
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      this.games = this.shuffleArray(
        data.games.filter((game) => game.status === "available"),
      );
      if (!this.games.length) {
        this.showError("No games available", "Please try again later.");
        return;
      }

      this.buildGridView();
      this.filterGridView();
      this.scrollMessage.replaceChildren();
      this.selectionLayout.hidden = false;
      this.setupControls();
      this.updateButtons();
      this.ensureViewBuilt(window.viewManager.currentView);
    } catch (error) {
      console.error("Failed to load games:", error);
      this.showError("Game over", "The games couldn’t load. Please try again.");
    }
  }

  shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  ensureViewBuilt(viewName) {
    if (!this.games.length) return;

    if (viewName === "scroll") {
      this.renderScrollView();
    } else if (viewName === "arcade") {
      if (!this.arcadeViewBuilt) {
        this.buildArcadeView();
        this.arcadeViewBuilt = true;
      }
      this.updateArcadeStatus();
    }
  }

  buildArcadeView() {
    if (!this.gameCards) return;

    this.gameCards.innerHTML = "";

    const fragment = document.createDocumentFragment();

    this.games.forEach((game, i) => {
      const card = document.createElement("div");
      card.className = "arcade-game-card";
      card.dataset.index = i;

      card.innerHTML = `
        <h2 class="arcade-game-card-title">
          <span class="game-emoji" aria-hidden="true"></span><span></span>
        </h2>
        <p class="arcade-game-card-description"></p>
        <p class="arcade-game-card-author"></p>
      `;
      card.prepend(this.createPreview(game, "arcade-game-card-image", true));
      const title = card.querySelector(".arcade-game-card-title");
      title.firstElementChild.hidden = !game.emoji;
      title.firstElementChild.textContent = game.emoji || "";
      title.lastElementChild.textContent = game.name;
      card.querySelector(".arcade-game-card-description").textContent =
        game.description;
      const byline = card.querySelector(".arcade-game-card-author");
      if (game.author) {
        byline.textContent = `By ${game.author}`;
      } else {
        byline.remove();
      }

      fragment.appendChild(card);
    });

    this.gameCards.appendChild(fragment);

    if (!this.arcadeCardsDelegated) {
      this.gameCards.addEventListener("click", (e) => {
        const card = e.target.closest(".arcade-game-card");
        if (!card || !this.isPowered) return;

        const i = parseInt(card.dataset.index);
        if (this.selectedIndex === i) {
          this.playGame(this.games[i]);
        } else {
          this.selectGame(i);
        }
      });
      this.arcadeCardsDelegated = true;
    }

    this.positionArcadeCards();
  }

  positionArcadeCards() {
    if (!this.gameCards) return;

    const cards = this.gameCards.children;
    if (cards.length === 0) return;

    const selectedIdx = this.selectedIndex;
    const isFullScreen = document.body.classList.contains("arcade-mode");
    let offsetPerCard = 100;
    if (isFullScreen) {
      const containerW = this.gameCards.offsetWidth;
      const cardW = cards[0].offsetWidth;
      if (containerW > 0 && cardW > 0) {
        // Show peek of adjacent card
        const peek = Math.max(40, cardW * 0.22);
        offsetPerCard = Math.round((containerW + cardW) / 2 - peek);
      } else {
        offsetPerCard = 520;
      }
    }

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const distance = i - selectedIdx;
      const isSelected = i === selectedIdx;

      card.style.setProperty("--card-offset", distance * offsetPerCard);
      card.style.setProperty("--card-scale", isSelected ? 1 : 0.85);
      card.style.zIndex = isSelected ? 10 : Math.max(0, 5 - Math.abs(distance));
      card.classList.toggle("selected", isSelected);
      card.setAttribute("aria-hidden", !isSelected);
    }
  }

  updateArcadeStatus() {
    const game = this.games[this.selectedIndex];
    const position = `${this.selectedIndex + 1} of ${this.games.length}`;
    this.arcadePosition.textContent = position;
    this.arcadeStatus.textContent = `${game.name}, ${position}`;
    this.arcadePlay.setAttribute("aria-label", `Start ${game.name}`);
  }

  renderScrollView(steps = 0) {
    const count = this.games.length;
    const game = this.games[this.selectedIndex];
    const restoreFocus = this.gameList.contains(document.activeElement);
    const items = document.createDocumentFragment();

    // Only the five visible choices belong in the tab order
    const visible = Math.min(count, 5);
    const middle = Math.floor(visible / 2);
    const first = this.selectedIndex - middle;
    const highlight = document.createElement("span");
    highlight.className = "game-highlight";
    highlight.setAttribute("aria-hidden", "true");
    highlight.style.gridRow = `${middle + 1} / span 1`;
    highlight.textContent = game.emoji || "";
    items.append(highlight);

    for (let i = 0; i < visible; i++) {
      const index = (first + i + count) % count;
      const choice = this.games[index];
      const item = document.createElement("button");
      item.className = "game-item";
      item.classList.toggle("selected", index === this.selectedIndex);
      item.setAttribute("aria-pressed", index === this.selectedIndex);
      item.setAttribute("aria-label", choice.name);
      item.innerHTML =
        '<span class="game-name"></span><span class="game-subtitle"></span>';
      item.firstElementChild.textContent = choice.name;
      item.lastElementChild.textContent = choice.subtitle || choice.description;
      item.addEventListener("click", () => this.selectGame(index, i - middle));
      if (index === this.selectedIndex) items.append(this.gamePosition);
      items.append(item);
    }
    const animate =
      steps && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (animate && this.gameList.offsetHeight) {
      this.slideRows(items, steps);
    } else {
      this.gameList.replaceChildren(items);
      if (animate) {
        this.previewFrame.parentElement.animate(
          [{ transform: `translateX(${steps * 12}px)` }, { transform: "none" }],
          { duration: 160, easing: "ease-out" },
        );
      }
    }
    if (restoreFocus) {
      this.gameList.querySelector(".selected").focus({ preventScroll: true });
    }

    this.navUp.disabled = count === 1;
    this.navDown.disabled = count === 1;
    this.gamePosition.textContent = `${this.selectedIndex + 1} of ${count}`;
    this.scrollStatus.textContent = `${game.name}, ${this.gamePosition.textContent}`;
    this.previewFrame.replaceChildren(this.createPreview(game, "game-preview"));
    this.previewFrame.setAttribute("aria-label", `Play ${game.name}`);
    this.selectedGameTitle.textContent = game.name;
    this.gameDescription.textContent = game.description;
    this.scrollGameAuthor.hidden = !game.author;
    this.scrollGameAuthor.textContent = game.author ? `By ${game.author}` : "";
    this.gameStatus.setAttribute(
      "aria-label",
      `Press Start to play ${game.name}`,
    );
  }

  slideRows(items, steps) {
    // Read the current positions so a new key press can interrupt a slide.
    const bounds = this.gameList.getBoundingClientRect();
    const rows = [...this.gameList.querySelectorAll(".game-item")];
    const tops = rows.map(
      (row) => row.getBoundingClientRect().top - bounds.top,
    );
    const stride = tops[1] - tops[0];
    const distance = steps * stride + tops[0];
    const slide = (row, end) =>
      row.animate(
        [
          { transform: `translateY(${end + distance}px)` },
          { transform: `translateY(${end}px)` },
        ],
        {
          duration: 170,
          easing: "cubic-bezier(0.2, 0.7, 0.3, 1)",
          fill: row.inert ? "forwards" : "none",
        },
      );

    this.gameList.replaceChildren(items);
    const choices = this.gameList.querySelectorAll(".game-item");
    choices.forEach((row) => slide(row, 0));

    // Keep the outgoing rows visible until they clear the edge of the list
    rows.forEach((row, i) => {
      if (tops[i] <= -stride || tops[i] >= bounds.height) return;
      const target = Math.round((tops[i] - distance) / stride);
      if (target >= 0 && target < choices.length) return;
      const outgoing = row.cloneNode(true);
      outgoing.inert = true;
      outgoing.classList.remove("selected");
      this.gameList.append(outgoing);
      slide(outgoing, target * stride).onfinish = () => outgoing.remove();
    });
  }

  createPreview(game, className, lazy = false) {
    const image = document.createElement("img");
    image.className = className;
    image.alt = "";
    if (lazy) image.loading = "lazy";
    image.addEventListener("error", () => {
      const fallback = document.createElement("span");
      fallback.className = "preview-fallback";
      fallback.textContent = game.name;
      image.replaceWith(fallback);
    });
    image.src = `assets/previews/${game.preview}`;
    return image;
  }

  playGame(game = null) {
    const targetGame = game || this.games[this.selectedIndex];
    if (!targetGame) return;

    const inArcadeMode =
      this.arcadeView && this.arcadeView.style.display !== "none";

    if (inArcadeMode) {
      if (!this.isPowered) return;

      if (this.credits <= 0) {
        this.showInsertCoinOverlay();
        this.highlightCoinSlot();
        return;
      }

      this.credits--;
      this.updateCredits();

      if (this.credits === 0) {
        setTimeout(() => {
          this.highlightCoinSlot();
          this.showInsertCoinOverlay();
        }, 500);
      }
    }

    if (targetGame.url) {
      window.open(targetGame.url, "_blank", "noopener");
    }
  }

  buildGridView() {
    const fragment = document.createDocumentFragment();
    this.cards = this.games.map((game, i) => {
      const card = document.createElement("a");
      card.className = "grid-arcade-game-card";
      card.href = game.url;
      card.target = "_blank";
      card.rel = "noopener";
      card.dataset.game = game.id;
      card.setAttribute("aria-label", `Play ${game.name}`);
      card.innerHTML = `
        <div class="grid-game-image-wrap"></div>
        <div class="grid-game-body">
          <h2 class="grid-game-title"></h2>
          <p class="grid-game-description"></p>
          <p class="grid-game-author"></p>
          <p class="game-tags"></p>
        </div>
      `;
      card
        .querySelector(".grid-game-image-wrap")
        .append(this.createPreview(game, "grid-game-image", i >= 6));
      card.querySelector(".grid-game-title").textContent = game.name;
      card.querySelector(".grid-game-description").textContent =
        game.description;
      const byline = card.querySelector(".grid-game-author");
      byline.hidden = !game.author;
      if (game.author) byline.textContent = `By ${game.author}`;
      const tags = card.querySelector(".game-tags");
      tags.hidden = !game.tags?.length;
      tags.textContent = (game.tags || [])
        .map((tag) => TAG_LABELS[tag] || tag[0].toUpperCase() + tag.slice(1))
        .join(" · ");
      fragment.append(card);
      return card;
    });
    this.gamesGrid.replaceChildren(fragment);
  }

  filterGridView() {
    if (!this.games.length) return;
    const { query, category, event, daily, mobile } =
      this.filterControls.elements;
    const search = query.value.trim().toLowerCase();
    const tags = [
      category.value,
      event.value,
      daily.checked && "daily",
      mobile.checked && "mobile",
    ].filter(Boolean);

    let count = 0;
    this.games.forEach((game, index) => {
      const matches =
        game.name.toLowerCase().includes(search) &&
        tags.every((tag) => game.tags?.includes(tag));
      this.cards[index].hidden = !matches;
      if (matches) count++;
    });

    this.gameCount.textContent = `${count} ${count === 1 ? "game" : "games"}`;
    this.clearFilters.hidden = !search && !tags.length;
    this.gamesGrid.querySelector(".no-results")?.remove();
    if (!count) {
      const message = document.createElement("div");
      message.className = "no-results";
      message.setAttribute("role", "status");
      message.innerHTML =
        "<p>No games found</p><p>Try another title or clear the filters.</p>";
      this.gamesGrid.append(message);
    }
  }

  setupFilters() {
    this.filterControls.addEventListener("input", () => this.filterGridView());
    this.filterControls.addEventListener("submit", (e) => e.preventDefault());
    this.filterControls.addEventListener("reset", () => {
      // The browser fires reset before it restores the field values.
      requestAnimationFrame(() => {
        this.filterGridView();
        this.filterControls.elements.query.focus();
      });
    });
  }

  selectGame(index, steps = 0) {
    if (
      index === this.selectedIndex ||
      index < 0 ||
      index >= this.games.length
    ) {
      return;
    }
    if (window.viewManager.currentView === "scroll") {
      this.selectedIndex = index;
      this.renderScrollView(steps);
      return;
    }
    if (this.isTransitioning) return;

    this.selectedIndex = index;
    this.isTransitioning = true;
    this.positionArcadeCards();
    this.updateArcadeStatus();
    this.updateButtons();
    setTimeout(() => {
      this.isTransitioning = false;
    }, 150);
  }

  updateButtons() {
    const disabled = !this.isPowered || !this.games.length;
    [this.arcadeLeft, this.arcadeRight, this.arcadePlay].forEach((btn) => {
      if (btn) btn.disabled = disabled;
    });
  }

  move(direction) {
    const count = this.games.length;
    if (count < 2) return;
    const step = direction === "prev" ? -1 : 1;
    const next = (this.selectedIndex + step + count) % count;
    this.selectGame(next, step);
  }

  setupControls() {
    // Arcade buttons
    this.arcadeLeft?.addEventListener("click", () => {
      if (this.isPowered) this.move("prev");
    });

    this.arcadeRight?.addEventListener("click", () => {
      if (this.isPowered) this.move("next");
    });

    this.arcadePlay?.addEventListener("click", () => {
      if (this.isPowered) this.playGame();
    });

    // Power and coin
    this.powerButton?.addEventListener("click", () => this.togglePower());
    this.coinSlot?.addEventListener("click", () => this.addCoin());

    // Scroll view buttons
    this.navUp?.addEventListener("click", () => this.move("prev"));
    this.navDown?.addEventListener("click", () => this.move("next"));

    this.gameStatus.addEventListener("click", () => this.playGame());
    this.previewFrame.addEventListener("click", () => this.playGame());

    let lastWheel = -Infinity;
    this.gameList.addEventListener(
      "wheel",
      (e) => {
        if (e.ctrlKey || e.metaKey || !e.deltaY || this.games.length < 2) {
          return;
        }
        const bounds = this.selectionLayout.getBoundingClientRect();
        if (bounds.top < 0 || bounds.bottom > window.innerHeight) return;
        e.preventDefault();
        if (e.timeStamp - lastWheel < 150) return;
        lastWheel = e.timeStamp;
        this.move(e.deltaY > 0 ? "next" : "prev");
      },
      { passive: false },
    );

    let swipe;
    this.selectionLayout.addEventListener(
      "touchstart",
      (e) => {
        swipe = e.touches.length === 1 ? e.touches[0] : null;
      },
      { passive: true },
    );
    this.selectionLayout.addEventListener(
      "touchend",
      (e) => {
        if (!swipe) return;
        const dx = e.changedTouches[0].clientX - swipe.clientX;
        const dy = e.changedTouches[0].clientY - swipe.clientY;
        swipe = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          this.move(dx < 0 ? "next" : "prev");
        }
      },
      { passive: true },
    );

    // Keyboard controls
    document.addEventListener("keydown", (e) => this.handleKeys(e));
    document.addEventListener("keyup", (e) => {
      if (this.pressedArrow?.key === e.key) this.releaseArrow();
    });
    window.addEventListener("blur", () => this.releaseArrow());
    window.addEventListener("resize", () => this.handleResize(), {
      passive: true,
    });

    // Touch swipe
    if (this.gameCards) {
      let touchStartX = 0;
      let touchStartY = 0;

      this.gameCards.addEventListener(
        "touchstart",
        (e) => {
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
        },
        { passive: true },
      );

      this.gameCards.addEventListener(
        "touchend",
        (e) => {
          if (!this.isPowered) return;
          const dx = e.changedTouches[0].clientX - touchStartX;
          const dy = e.changedTouches[0].clientY - touchStartY;
          // Horizontal swipes only
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            if (dx < 0) this.move("next");
            else this.move("prev");
          }
        },
        { passive: true },
      );
    }
  }

  handleKeys(e) {
    // Leave browser shortcuts alone
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    const view = window.viewManager?.currentView;
    if (view !== "arcade" && view !== "scroll") return;

    const key = e.key;
    const inArcade = view === "arcade";
    const canMove = !inArcade || this.isPowered;

    if (inArcade && (key === "c" || key === "C")) {
      this.addCoin();
      return;
    }
    if (inArcade && (key === "p" || key === "P")) {
      this.togglePower();
      return;
    }

    const previous = key === "ArrowUp" || key === "ArrowLeft";
    if (previous || key === "ArrowDown" || key === "ArrowRight") {
      e.preventDefault();
      if (inArcade) {
        this.pressButton(previous ? "left" : "right");
      } else {
        this.pressArrow(previous ? this.navUp : this.navDown, key);
      }
      if (canMove) this.move(previous ? "prev" : "next");
    } else if (key === "Enter" || key === " ") {
      if (e.target.closest("button, a, input")) return;
      e.preventDefault();
      if (inArcade) this.pressButton("play");
      if (canMove) this.playGame();
    }
  }

  pressArrow(button, key) {
    if (button.disabled || this.pressedArrow?.key === key) return;
    clearTimeout(this.arrowReleaseTimer);
    this.pressedArrow?.button.classList.remove("button-pressed");
    button.classList.add("button-pressed");
    this.pressedArrow = { button, key, start: performance.now() };
  }

  releaseArrow() {
    if (!this.pressedArrow?.key) return;
    const { button, start } = this.pressedArrow;
    this.pressedArrow.key = null;
    // Keep quick taps visible without delaying navigation.
    this.arrowReleaseTimer = setTimeout(
      () => {
        button.classList.remove("button-pressed");
        this.pressedArrow = null;
      },
      Math.max(0, 150 - (performance.now() - start)),
    );
  }

  handleResize() {
    if (this.resizeTimer) clearTimeout(this.resizeTimer);

    this.resizeTimer = setTimeout(() => {
      const view = window.viewManager?.currentView;
      if (view === "arcade") {
        this.positionArcadeCards();
      }
      this.resizeTimer = null;
    }, 150);
  }

  pressButton(type) {
    const buttons = {
      left: this.arcadeLeft,
      right: this.arcadeRight,
      play: this.arcadePlay,
    };

    const button = buttons[type];
    if (button && !button.disabled) {
      button.classList.add("button-pressed");
      setTimeout(() => {
        button.classList.remove("button-pressed");
      }, 150);
    }
  }

  showError(title, detail) {
    this.filterControls.hidden = true;
    for (const container of [
      this.gamesGrid,
      this.scrollMessage,
      this.gameCards,
    ]) {
      const message = document.createElement("div");
      message.className = "no-results";
      message.setAttribute("role", "status");
      message.innerHTML = `<p>${title}</p><p>${detail}</p>`;
      if (container === this.gameCards) {
        message.lastElementChild.textContent = "Refresh the page to try again.";
      } else {
        const retry = document.createElement("button");
        retry.className = "text-button";
        retry.textContent = "Retry";
        retry.addEventListener("click", () => {
          for (const el of [
            this.gamesGrid,
            this.scrollMessage,
            this.gameCards,
          ]) {
            el.innerHTML =
              '<p class="loading-message" role="status">Loading…</p>';
          }
          this.filterControls.hidden = false;
          this.loadGames();
        });
        message.append(retry);
      }
      container.replaceChildren(message);
    }
  }

  togglePower() {
    this.isPowered = !this.isPowered;

    if (this.isPowered) {
      this.cabinet?.classList.remove("powered-off");
      this.powerButton?.classList.remove("off");

      if (this.credits === 0) {
        setTimeout(() => {
          this.highlightCoinSlot();
          this.showInsertCoinOverlay();
        }, 500);
      }
    } else {
      this.cabinet?.classList.add("powered-off");
      this.powerButton?.classList.add("off");
      this.coinSlot?.classList.remove("needs-coins");
      this.hideInsertCoinOverlay();
    }

    this.updateButtons();
  }

  showInsertCoinOverlay() {
    if (!this.insertCoinOverlay) return;
    this.insertCoinOverlay.classList.add("visible");
    this.insertCoinOverlay.setAttribute("aria-hidden", "false");
    this.arcadeStatus.textContent = "Insert coin";
  }

  hideInsertCoinOverlay() {
    if (!this.insertCoinOverlay) return;
    this.insertCoinOverlay.classList.remove("visible");
    this.insertCoinOverlay.setAttribute("aria-hidden", "true");
  }

  addCoin() {
    if (!this.isPowered) return;

    this.credits++;
    this.updateCredits(true);
    this.coinSlot?.classList.remove("needs-coins");
    this.hideInsertCoinOverlay();

    // Flash insert effect
    this.coinSlot?.classList.remove("coin-inserted");
    requestAnimationFrame(() => {
      this.coinSlot?.classList.add("coin-inserted");
      setTimeout(() => this.coinSlot?.classList.remove("coin-inserted"), 500);
    });
  }

  highlightCoinSlot() {
    this.coinSlot?.classList.add("needs-coins");
  }

  updateCredits(flash = false) {
    if (!this.creditsDisplay) return;

    this.creditsDisplay.textContent = `Credits: ${this.credits}`;
    if (flash) {
      this.creditsDisplay.classList.remove("credits-flash");
      void this.creditsDisplay.offsetWidth;
      this.creditsDisplay.classList.add("credits-flash");
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  window.viewManager = new ViewManager();
  window.wikiGamesArcade = new WikiGamesArcade();
  initSpaceMarquee();
});

function initSpaceMarquee() {
  const starsEl = document.getElementById("spaceStars");
  if (!starsEl) return;

  // Build randomised star field
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 140; i++) {
    const star = document.createElement("div");
    const size = 0.4 + Math.random() * 2.2;
    const opacity = 0.2 + Math.random() * 0.75;

    star.className = "space-star";
    star.style.cssText =
      `left:${(Math.random() * 100).toFixed(2)}%;` +
      `top:${(Math.random() * 100).toFixed(2)}%;` +
      `width:${size.toFixed(2)}px;height:${size.toFixed(2)}px;` +
      `opacity:${opacity.toFixed(2)};`;

    frag.appendChild(star);
  }
  starsEl.appendChild(frag);
}
