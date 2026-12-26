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

    const ofNumber = text.match(/\bof\s+(?:(about|over)\s+)?([\d,]+)(\+)?/i);
    if (ofNumber) {
      const count = Number.parseInt(ofNumber[2].replace(/,/g, ""), 10);
      const hasPlus = Boolean(ofNumber[3]);
      const qualifier = (ofNumber[1] || "").toLowerCase();
      const approximate = qualifier === "about" || qualifier === "over" || hasPlus;
      if (Number.isFinite(count) && count >= 0) {
        return {
          count,
          approximate,
          display: hasPlus || qualifier === "over" ? `${count.toLocaleString()}+` : count.toLocaleString()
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
  function readCurrentCount(cachedMain = null) {
    const main = cachedMain || getActiveMain();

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

    let cachedMain = null;
    let lastMainLookup = 0;
    while (Date.now() < deadline) {
      const now = Date.now();
      if (!cachedMain || !cachedMain.isConnected || now - lastMainLookup > 1200) {
        cachedMain = getActiveMain();
        lastMainLookup = now;
      }
      const loading = isLoading();
      const result = readCurrentCount(cachedMain);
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

  function getActionLabel(el) {
    return [
      el.getAttribute("aria-label") || "",
      el.getAttribute("data-tooltip") || "",
      (el.textContent || "").trim()
    ].map((s) => s.replace(/\s+/g, " ").trim());
  }

  function findToolbarActionButton(main, action) {
    const toolbars = getVisibleToolbar(main);
    const candidates = [];
    for (const bar of toolbars) {
      const items = [...bar.querySelectorAll('div[role="button"], button')].filter(isVisible);
      candidates.push(...items);
    }

    if (action === "delete") {
      return candidates.find((el) =>
        getActionLabel(el).some((label) => /^delete forever$/i.test(label))
      ) || candidates.find((el) =>
        getActionLabel(el).some((label) => /\bdelete forever\b/i.test(label))
      ) || null;
    }

    const patterns = {
      trash: (label) => /^(delete|eliminar|supprimer|löschen|bin)$/i.test(label) || /\bmove to trash\b/i.test(label),
      archive: (label) => /^(archive|archivar|archiver|archivieren)$/i.test(label),
      "mark-read": (label) => /^(mark as read|marcar como leído|marquer comme lu|als gelesen markieren)$/i.test(label)
    };
    const matches = patterns[action];
    return matches
      ? candidates.find((el) => getActionLabel(el).some((label) => matches(label) && !/forever/i.test(label))) || null
      : null;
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
      if (/moved to trash|moved to|deleted forever|conversations? deleted|bulk action|has been deleted|archived|marked as read/i.test(text)) {
        return text;
      }
    }
    return "";
  }

  function getRowCheckbox(row) {
    return [...row.querySelectorAll('[role="checkbox"]')].find(isVisible) || null;
  }

  function selectVisibleRows(main, maxItems) {
    const toolbarCheckbox = findSelectAllCheckbox(main);
    const toolbarState = toolbarCheckbox?.getAttribute("aria-checked");
    if (toolbarState === "true" || toolbarState === "mixed") {
      throw new Error("Clear any existing Gmail conversation selection, then run the action again.");
    }

    const rows = [...main.querySelectorAll("tr.zA")].filter(isVisible);
    const entries = rows.map((row) => ({ row, checkbox: getRowCheckbox(row) }));
    if (entries.some((entry) => !entry.checkbox)) {
      throw new Error("Could not identify Gmail conversation checkboxes. No action was applied.");
    }

    const selectedEntries = entries.filter(({ checkbox }) => checkbox.getAttribute("aria-checked") === "true");
    if (selectedEntries.length > 0) {
      throw new Error("Clear any existing Gmail conversation selection, then run the action again.");
    }

    const selected = entries.slice(0, Math.min(maxItems, entries.length));
    if (selected.length === 0) {
      throw new Error("No visible Gmail conversations could be selected for this action.");
    }
    for (const { checkbox } of selected) {
      clickElement(checkbox);
    }
    return { selectedCount: selected.length, selectedCheckboxes: selected.map(({ checkbox }) => checkbox) };
  }

  function clearSelectedRows(checkboxes) {
    for (const checkbox of checkboxes) {
      if (checkbox.isConnected && checkbox.getAttribute("aria-checked") === "true") {
        clickElement(checkbox);
      }
    }
  }

  async function waitForOldToastToClear() {
    if (!readActionToast()) {
      return;
    }
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline && readActionToast()) {
      await SLEEP(200);
    }
    if (readActionToast()) {
      throw new Error("Gmail is still showing a previous action confirmation. Wait for it to clear and retry.");
    }
  }

  async function moveToLabelAction(main, destinationLabel) {
    const toolbarButtons = getVisibleToolbar(main)
      .flatMap((bar) => [...bar.querySelectorAll('div[role="button"], button')])
      .filter(isVisible);
    const moveButton = toolbarButtons.find((el) =>
      getActionLabel(el).some((label) => /^move to$/i.test(label))
    );
    if (!moveButton) {
      throw new Error("Could not find Gmail's Move to toolbar menu. No conversation was moved.");
    }

    clickElement(moveButton);
    await SLEEP(400);
    const menus = [...document.querySelectorAll('[role="menu"], .J-M')].filter(isVisible);
    const menu = menus.at(-1);
    if (!menu) {
      throw new Error("Gmail's Move to menu did not open. No conversation was moved.");
    }
    const items = [...menu.querySelectorAll('[role="menuitem"], [role="menuitemcheckbox"], [role="option"]')]
      .filter(isVisible)
      .filter((el) => {
        const name = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim();
        return name === destinationLabel;
      });
    if (items.length !== 1) {
      throw new Error(`Could not find one exact “${destinationLabel}” destination in Gmail's Move to menu. No conversation was moved.`);
    }

    clickElement(items[0]);
  }

  async function waitForActionResult(before) {
    let after = before;
    const deadline = Date.now() + 12000;
    await SLEEP(900);
    while (Date.now() < deadline) {
      const toast = readActionToast();
      if (!isLoading()) {
        after = readCurrentCount();
        if (after.count < before.count || after.emptyDetected || toast) {
          return { confirmed: true };
        }
      }
      await SLEEP(350);
    }
    return { confirmed: false };
  }

  async function actOnCurrentQuery(query, action, destinationLabel, requestedMaxItems) {
    const maxItems = Math.min(10000, Math.max(1, Number.parseInt(requestedMaxItems, 10) || 500));
    let initialCount = 0;
    let current = { count: 0, approximate: false, display: "0" };
    let processedCount = 0;
    let passes = 0;
    const maxPasses = Math.min(1000, Math.ceil(maxItems / 10) + 2);

    try {
      current = await navigateToSearch(query);
      initialCount = current.count;
      while (passes < maxPasses && current.count > 0 && processedCount < maxItems) {
        await waitForOldToastToClear();
        const main = getActiveMain();
        const batch = selectVisibleRows(main, maxItems - processedCount);
        await SLEEP(350);
        try {
          const moveSpamToTrash = action === "trash" && /\bin:spam\b/.test(query);
          if (action === "label" || moveSpamToTrash) {
            await moveToLabelAction(main, moveSpamToTrash ? "Trash" : destinationLabel);
          } else {
            const actionButton = findToolbarActionButton(main, action);
            if (!actionButton) {
              throw new Error(`Could not find Gmail's ${action} toolbar button. No action was applied.`);
            }
            clickElement(actionButton);
            if (action === "delete" || action === "trash") {
              await confirmGmailDialogIfPresent();
            }
          }
        } catch (error) {
          clearSelectedRows(batch.selectedCheckboxes);
          throw error;
        }

        let result = await waitForActionResult(current);
        if (!result.confirmed && !readActionToast()) {
          await SLEEP(600);
          result = await waitForActionResult(current);
        }
        passes += 1;
        if (!result.confirmed) {
          clearSelectedRows(batch.selectedCheckboxes);
          throw new Error("Gmail did not confirm the action. Please check the Gmail tab directly.");
        }

        processedCount += batch.selectedCount;
        current = await navigateToSearch(query);
      }
      return {
        ok: true,
        initialCount,
        remainingCount: current.count,
        remainingDisplay: current.display,
        remainingApproximate: current.approximate,
        processedCount,
        passes
      };
    } catch (error) {
      return {
        ok: false,
        initialCount,
        remainingCount: current.count,
        remainingDisplay: current.display,
        remainingApproximate: current.approximate,
        processedCount,
        passes,
        error: error.message
      };
    }
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== "string") {
      return false;
    }

    if (message.type === "PING") {
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === "CHECK_LAYOUT") {
      const main = getActiveMain();
      const toolbars = getVisibleToolbar(main);
      const selectAll = findSelectAllCheckbox(main);
      sendResponse({
        ok: true,
        layout: {
          hasMain: main !== document,
          hasToolbar: toolbars.length > 0,
          hasSelectAll: Boolean(selectAll)
        }
      });
      return false;
    }

    if (message.type === "SCAN_QUERY") {
      navigateToSearch(message.query)
        .then((result) => sendResponse({ ok: true, result }))
        .catch((error) => sendResponse({ ok: false, error: error.message }));
      return true;
    }

    if (message.type === "DELETE_QUERY") {
      actOnCurrentQuery(
        message.query,
        message.permanent ? "delete" : "trash",
        "",
        message.maxItems
      )
        .then((result) => sendResponse({ ok: result.ok, result, error: result.error }))
        .catch((error) => sendResponse({ ok: false, error: error.message }));
      return true;
    }

    if (message.type === "UNDO_LAST_ACTION") {
      const undoButtons = [...document.querySelectorAll('span#link_undo, [role="alert"] button, div.bAq span[role="link"]')]
        .filter(isVisible)
        .filter((el) => /\bundo\b/i.test((el.textContent || el.getAttribute("aria-label") || "").trim()));
      if (undoButtons.length === 0) {
        sendResponse({ ok: false, error: "Gmail's Undo toast is no longer visible. Check Trash directly to restore." });
        return false;
      }
      clickElement(undoButtons[0]);
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === "OPEN_TRASH_FOR_RESTORE") {
      navigateToSearch(message.query || "in:trash")
        .then((result) => sendResponse({ ok: true, result }))
        .catch((error) => sendResponse({ ok: false, error: error.message }));
      return true;
    }

    if (message.type === "ACT_ON_QUERY") {
      actOnCurrentQuery(message.query, message.action, message.destinationLabel, message.maxItems)
        .then((result) => sendResponse({ ok: result.ok, result, error: result.error }))
        .catch((error) => sendResponse({ ok: false, error: error.message }));
      return true;
    }

    return false;
  });
})();
