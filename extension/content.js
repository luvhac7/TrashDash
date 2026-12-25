(() => {
  if (window.__TRASHDASH_BRIDGE__) {
    return;
  }
  window.__TRASHDASH_BRIDGE__ = true;

  const SLEEP = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function isVisible(el) {
    if (!el || !el.isConnected) {
      return false;
    }
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function clickElement(el) {
    el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window }));
    el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window }));
    el.click();
  }

  function parseCountText(rawText) {
    if (!rawText || typeof rawText !== "string") {
      return null;
    }
    const text = rawText.replace(/\s+/g, " ").trim();

    const ofNumber = text.match(/\bof\s+(?:about\s+)?([\d,]+)\b/i);
    if (ofNumber) {
      const count = Number.parseInt(ofNumber[1].replace(/,/g, ""), 10);
      if (Number.isFinite(count) && count >= 0) {
        return {
          count,
          approximate: /\babout\b/i.test(text),
          display: count.toLocaleString()
        };
      }
    }

    const ofMany = text.match(/\d[\d,]*\s*[–-]\s*([\d,]+)\s+of\s+many\b/i);
    if (ofMany) {
      const count = Number.parseInt(ofMany[1].replace(/,/g, ""), 10);
      if (Number.isFinite(count) && count > 0) {
        return {
          count,
          approximate: true,
          display: `${count.toLocaleString()}+`
        };
      }
    }

    return null;
  }

  function getActiveMain() {
    const mains = [...document.querySelectorAll('div[role="main"]')];
    return mains.find(isVisible) || document;
  }

  function getVisibleToolbar(main) {
    const toolbars = [...main.querySelectorAll('div[gh="tm"], div[gh="mtb"], .D.E.G-atb')];
    return toolbars.filter(isVisible);
  }

  function isLoading() {
    const indicators = [...document.querySelectorAll('.vY.nX, div[role="progressbar"], .aQb')];
    return indicators.some((el) => isVisible(el) && /loading/i.test(el.textContent || ""));
  }

  /**
   * Read ONLY the pagination count label or element length.
   * Never reads message subjects, senders, snippets, bodies, or attachments.
   */
  function readCurrentCount() {
    const main = getActiveMain();

    // 1. Check empty-search placeholder (e.g. "No messages matched your search.")
    const emptyCells = [...main.querySelectorAll("td.TC")].filter(isVisible);
    if (emptyCells.length > 0) {
      return { count: 0, approximate: false, display: "0", emptyDetected: true };
    }

    // 2. Check Gmail's pagination counter ("1–50 of 243" / "1–50 of many")
    const rangeNodes = [...main.querySelectorAll('div[gh="tm"] span.Dj, .D.E.G-atb span.Dj, .ar5 span.Dj')].filter(isVisible);
    for (const node of rangeNodes) {
      const parsed = parseCountText(node.textContent || "");
      if (parsed) {
        return { ...parsed, emptyDetected: parsed.count === 0 };
      }
    }

    // Also inspect direct visible pagination spans inside the top toolbar only
    const toolbars = getVisibleToolbar(main);
    for (const bar of toolbars) {
      const spans = [...bar.querySelectorAll("span")].filter(isVisible);
      for (const span of spans) {
        if (span.children.length > 3) {
          continue;
        }
        const parsed = parseCountText(span.textContent || "");
        if (parsed) {
          return { ...parsed, emptyDetected: parsed.count === 0 };
        }
      }
    }

    // 3. Fallback: count visible row elements only (never reads row text!)
    const rowCount = [...main.querySelectorAll("tr.zA")].filter(isVisible).length;
    if (rowCount > 0) {
      return {
        count: rowCount,
        approximate: false,
        display: rowCount.toLocaleString(),
        emptyDetected: false
      };
    }

    return { count: 0, approximate: false, display: "0", emptyDetected: true };
  }

  async function navigateToSearch(query) {
    const targetHash = `#search/${encodeURIComponent(query)}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      // Force refresh if already on same query by dispatching hashchange + waiting
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }

    // Give Gmail a moment to switch views before polling
    await SLEEP(550);

    const deadline = Date.now() + 9000;
    let lastSig = "";
    let stableTicks = 0;

    while (Date.now() < deadline) {
      const loading = isLoading();
      const result = readCurrentCount();
      const hashOk = decodeURIComponent(window.location.hash) === `#search/${query}` ||
        window.location.hash === targetHash;

      if (hashOk && !loading) {
        const sig = `${result.display}:${result.emptyDetected}`;
        if (sig === lastSig) {
          stableTicks += 1;
          if (stableTicks >= 3) {
            return result;
          }
        } else {
          lastSig = sig;
          stableTicks = 0;
        }
      }
      await SLEEP(300);
    }

    return readCurrentCount();
  }

  function findSelectAllCheckbox(main) {
    const selectors = [
      'div[gh="tm"] span[role="checkbox"]',
      '.D.E.G-atb span[role="checkbox"]',
      '.G-tF span[role="checkbox"]',
      'div[role="checkbox"][aria-label*="Select" i]'
    ];
    for (const sel of selectors) {
      const el = [...main.querySelectorAll(sel)].find(isVisible);
      if (el) {
        return el;
      }
    }
    return null;
  }

  function findSelectAllMatchingBanner(main) {
    const links = [...main.querySelectorAll('span[role="link"], button, a')].filter(isVisible);
    return links.find((el) =>
      /select all (conversations|messages) that match this search/i.test((el.textContent || "").trim())
    ) || null;
  }

  function getActionLabel(el) {
    return [
      el.getAttribute("aria-label") || "",
      el.getAttribute("data-tooltip") || "",
      (el.textContent || "").trim()
    ].map((s) => s.replace(/\s+/g, " ").trim());
  }

  function findToolbarActionButton(main, permanent) {
    const toolbars = getVisibleToolbar(main);
    const candidates = [];
    for (const bar of toolbars) {
      const items = [...bar.querySelectorAll('div[role="button"], button')].filter(isVisible);
      candidates.push(...items);
    }

    if (permanent) {
      return candidates.find((el) =>
        getActionLabel(el).some((label) => /^delete forever$/i.test(label))
      ) || candidates.find((el) =>
        getActionLabel(el).some((label) => /\bdelete forever\b/i.test(label))
      ) || null;
    }

    return candidates.find((el) =>
      getActionLabel(el).some(
        (label) => (/^delete$/i.test(label) || /\bmove to trash\b/i.test(label)) && !/forever/i.test(label)
      )
    ) || null;
  }

  async function confirmGmailDialogIfPresent() {
    await SLEEP(400);
    const dialogs = [...document.querySelectorAll('div[role="alertdialog"], div[role="dialog"]')].filter(isVisible);
    for (const dialog of dialogs) {
      const okBtn =
        dialog.querySelector('button[name="ok"]') ||
        [...dialog.querySelectorAll('button, div[role="button"]')].find((el) =>
          isVisible(el) && /^(ok|delete|delete forever)$/i.test((el.textContent || "").trim())
        );
      if (okBtn) {
        clickElement(okBtn);
        return true;
      }
    }
    return false;
  }

  function readActionToast() {
    const alerts = [...document.querySelectorAll('div.bAq, span.bAq, div[role="alert"], div.vh')].filter(isVisible);
    for (const el of alerts) {
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (/moved to trash|deleted forever|conversations? deleted|bulk action|has been deleted/i.test(text)) {
        return text;
      }
    }
    return "";
  }

  async function deleteCurrentQuery(query, permanent) {
    const MAX_PASSES = 6;
    let totalBefore = 0;
    let passes = 0;
    let current = await navigateToSearch(query);
    totalBefore = current.count;

    if (current.count === 0) {
      return { ok: true, initialCount: 0, remainingCount: 0, passes: 0 };
    }

    while (passes < MAX_PASSES && current.count > 0) {
      const main = getActiveMain();
      const selectAll = findSelectAllCheckbox(main);
      if (!selectAll) {
        throw new Error(
          "Could not find Gmail's Select All checkbox. Make sure Gmail is visible and using the standard layout."
        );
      }

      if (selectAll.getAttribute("aria-checked") !== "true") {
        clickElement(selectAll);
        await SLEEP(450);
      }

      // If more than 1 page matches, click "Select all conversations that match this search"
      const selectAllBanner = findSelectAllMatchingBanner(main);
      const selectedAllMatching = Boolean(selectAllBanner);
      if (selectAllBanner) {
        clickElement(selectAllBanner);
        await SLEEP(450);
      }

      const actionBtn = findToolbarActionButton(main, permanent);
      if (!actionBtn) {
        // Unselect before aborting so the user's tab stays clean
        if (selectAll.getAttribute("aria-checked") === "true") {
          clickElement(selectAll);
        }
        const needed = permanent ? "Delete forever" : "Delete";
        throw new Error(
          `Could not find Gmail's "${needed}" toolbar button. Make sure Gmail language is English, or use "Open" to clean manually.`
        );
      }

      clickElement(actionBtn);
      await confirmGmailDialogIfPresent();

      // Wait for Gmail to process the deletion and show confirmation toast or drop count
      const beforeCount = current.count;
      const beforeApprox = current.approximate;
      let after = current;
      let toastMessage = "";
      const waitDeadline = Date.now() + 12000;
      await SLEEP(1200);
      while (Date.now() < waitDeadline) {
        const toast = readActionToast();
        if (toast) {
          toastMessage = toast;
        }
        if (!isLoading()) {
          after = readCurrentCount();
          if (after.count < beforeCount || after.emptyDetected) {
            break;
          }
          // When Gmail reports "1–50 of many", deleting 50 items can still show "1–50 of many".
          // If Gmail's own confirmation toast fired, treat this pass as succeeded.
          if (beforeApprox && toastMessage) {
            break;
          }
        }
        await SLEEP(450);
      }

      passes += 1;
      if (after.count >= beforeCount && !after.emptyDetected && !(beforeApprox && toastMessage)) {
        return {
          ok: false,
          initialCount: totalBefore,
          remainingCount: after.count,
          passes,
          error: "Gmail did not confirm the count decreased. Please check the Gmail tab directly."
        };
      }

      // If we clicked "Select all matching conversations" and Gmail confirmed via toast,
      // give Gmail time to clear asynchronously rather than looping immediately.
      if (selectedAllMatching && toastMessage && after.count >= beforeCount) {
        return {
          ok: true,
          initialCount: totalBefore,
          remainingCount: 0,
          passes,
          note: toastMessage
        };
      }

      current = after;
    }

    return {
      ok: true,
      initialCount: totalBefore,
      remainingCount: current.count,
      passes
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== "string") {
      return false;
    }

    if (message.type === "PING") {
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === "SCAN_QUERY") {
      navigateToSearch(message.query)
        .then((result) => sendResponse({ ok: true, result }))
        .catch((error) => sendResponse({ ok: false, error: error.message }));
      return true;
    }

    if (message.type === "DELETE_QUERY") {
      deleteCurrentQuery(message.query, Boolean(message.permanent))
        .then((result) => sendResponse({ ok: result.ok, result, error: result.error }))
        .catch((error) => sendResponse({ ok: false, error: error.message }));
      return true;
    }

    return false;
  });
})();
