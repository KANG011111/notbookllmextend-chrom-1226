document.getElementById('convertBtn').addEventListener('click', () => runAction(triggerConvertAllNotes));
document.getElementById('deleteNotesBtn').addEventListener('click', () => runAction(triggerDeleteAllNotes));
document.getElementById('deleteBothBtn').addEventListener('click', () => runAction(triggerDeleteBoth));
document.getElementById('saveChatBtn').addEventListener('click', () => runAction(triggerSaveChatToNotes));

async function runAction(func) {
    const statusDiv = document.getElementById('status');
    statusDiv.innerHTML = 'Starting...';

    let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: func,
    }, (results) => {
        if (chrome.runtime.lastError) {
            statusDiv.innerHTML = 'Error: ' + chrome.runtime.lastError.message;
        } else {
            const result = results[0].result;
            statusDiv.innerHTML = result.replace(/\n/g, '<br/>');
        }
    });
}

// ----------------------------------------------------------------------
// ACTION: CONVERT ALL (Unchanged, seems to work or at least not broken)
// ----------------------------------------------------------------------
async function triggerConvertAllNotes() {
    function sleep(ms) { return new Promise(d => setTimeout(d, ms)); }
    function querySelectorAllDeep(selector, root = document) {
        let results = Array.from(root.querySelectorAll(selector));
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null, false);
        let node;
        while (node = walker.nextNode()) {
            if (node.shadowRoot) { results = results.concat(querySelectorAllDeep(selector, node.shadowRoot)); }
        }
        return results;
    }

    const allIcons = querySelectorAllDeep('mat-icon, span.material-symbols-outlined');
    // Filter: Must be 'more_vert' AND on the right side of the screen (Notes area)
    const targetIcons = allIcons.filter(icon => {
        return icon.textContent.trim() === 'more_vert' &&
            icon.getBoundingClientRect().left > (window.innerWidth * 0.5);
    });

    if (targetIcons.length === 0) return "FAILED: No notes found.";

    for (const [index, icon] of targetIcons.entries()) {
        if (index > 20) break;
        let btn = icon.closest('button') || icon.closest('[role="button"]') || icon.parentElement;
        if (!btn) continue;
        btn.scrollIntoView({ block: "center", inline: "center" });
        btn.click();
        await sleep(600);
        const menuItems = document.querySelectorAll('[role="menuitem"], .mat-mdc-menu-item');
        for (const item of menuItems) {
            const text = (item.innerText || "").toLowerCase().replace(/\s/g, '');
            if (text.includes("將所有記事") || text.includes("docs_add_on") || text.includes("convertall")) {
                item.click();
                return "SUCCESS: Converted all notes!";
            }
        }
        document.body.click(); // Close
        await sleep(100);
    }
    return "FAILED: 'Convert All' not found.";
}

// ----------------------------------------------------------------------
// ACTION: DELETE ALL NOTES (Fixed: Stricter Right-Side check)
// ----------------------------------------------------------------------
async function triggerDeleteAllNotes() {
    function sleep(ms) { return new Promise(d => setTimeout(d, ms)); }
    function querySelectorAllDeep(selector, root = document) {
        let results = Array.from(root.querySelectorAll(selector));
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null, false);
        let node;
        while (node = walker.nextNode()) {
            if (node.shadowRoot) { results = results.concat(querySelectorAllDeep(selector, node.shadowRoot)); }
        }
        return results;
    }

    let deletedCount = 0;
    let safeguard = 0;
    const ignoredButtons = new Set();

    while (safeguard < 50) {
        safeguard++;
        const allIcons = querySelectorAllDeep('mat-icon, span.material-symbols-outlined');

        // Strategy: 
        // 1. Filter for 'more_vert'
        // 2. STRIOT LOCATION: Only right 35% of screen (Notes Panel). 
        //    (Previously 0.4 was too wide and caught Chat elements)
        const threshold = window.innerWidth * 0.65;

        let validIcons = allIcons.filter(icon => {
            const text = (icon.textContent || "").trim();
            if (text !== 'more_vert') return false;

            const rect = icon.getBoundingClientRect();
            return rect.left > threshold;
        });

        // Sort: Rightmost first (Notes panel is usually rightmost)
        validIcons.sort((a, b) => b.getBoundingClientRect().left - a.getBoundingClientRect().left);

        let targetBtn = null;
        for (const icon of validIcons) {
            let btn = icon.closest('button') || icon.closest('[role="button"]') || icon.parentElement;
            if (btn && !ignoredButtons.has(btn)) {
                targetBtn = btn;
                break;
            }
        }

        if (!targetBtn) break;

        targetBtn.scrollIntoView({ block: "center", inline: "center" });
        targetBtn.click();
        await sleep(800);

        // CHECK MENU CONTENT
        const menuItems = Array.from(document.querySelectorAll('[role="menuitem"], .mat-mdc-menu-item'));

        // Safety: Source Menu check
        const isSourceMenu = menuItems.some(item => {
            const t = (item.innerText || "").toLowerCase();
            return t.includes("移除來源") || t.includes("remove source");
        });

        if (isSourceMenu) {
            document.body.click();
            await sleep(300);
            ignoredButtons.add(targetBtn);
            continue;
        }

        const deleteItem = menuItems.find(item => {
            const t = (item.innerText || "").toLowerCase();
            return t.includes("delete") || t.includes("刪除");
        });

        if (deleteItem) {
            deleteItem.click();
            await sleep(1000);

            const dialogButtons = Array.from(document.querySelectorAll('mat-dialog-container button'));
            const confirmBtn = dialogButtons.find(b => {
                const t = (b.innerText || "").toLowerCase();
                return t.includes("delete") || t.includes("刪除") || t.includes("confirm");
            });

            if (confirmBtn) {
                confirmBtn.click();
                deletedCount++;
                await sleep(1500);
            } else {
                document.body.click();
                ignoredButtons.add(targetBtn);
            }
        } else {
            document.body.click();
            await sleep(300);
            ignoredButtons.add(targetBtn);
        }
    }
    return `Deleted ${deletedCount} notes.`;
}

// ----------------------------------------------------------------------
// ACTION: DELETE NOTES + CHECKED SOURCES
// ----------------------------------------------------------------------
async function triggerDeleteBoth() {
    function sleep(ms) { return new Promise(d => setTimeout(d, ms)); }
    function querySelectorAllDeep(selector, root = document) {
        let results = Array.from(root.querySelectorAll(selector));
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null, false);
        let node;
        while (node = walker.nextNode()) {
            if (node.shadowRoot) { results = results.concat(querySelectorAllDeep(selector, node.shadowRoot)); }
        }
        return results;
    }

    let log = "";

    // --- 1. DELETE NOTES (Same Logic as above) ---
    // Repetitive code but ensures standalone execution context
    let deletedCount = 0;
    let safeguard = 0;
    const ignoredButtons = new Set();
    const threshold = window.innerWidth * 0.7; // Even Stricter threshold (Right 30%)

    while (safeguard < 50) {
        safeguard++;
        const allIcons = querySelectorAllDeep('mat-icon, span.material-symbols-outlined');

        let validIcons = allIcons.filter(icon => {
            const text = (icon.textContent || "").trim();
            if (text !== 'more_vert') return false;
            const rect = icon.getBoundingClientRect();
            return rect.left > threshold;
        });

        validIcons.sort((a, b) => b.getBoundingClientRect().left - a.getBoundingClientRect().left);

        let targetBtn = null;
        for (const icon of validIcons) {
            let btn = icon.closest('button') || icon.closest('[role="button"]') || icon.parentElement;
            if (btn && !ignoredButtons.has(btn)) {
                targetBtn = btn;
                break;
            }
        }

        if (!targetBtn) break;

        targetBtn.scrollIntoView({ block: "center", inline: "center" });
        targetBtn.click();
        await sleep(800);

        const menuItems = Array.from(document.querySelectorAll('[role="menuitem"], .mat-mdc-menu-item'));
        const isSourceMenu = menuItems.some(item => {
            const t = (item.innerText || "").toLowerCase();
            return t.includes("移除來源") || t.includes("remove source");
        });

        if (isSourceMenu) {
            document.body.click();
            await sleep(300);
            ignoredButtons.add(targetBtn);
            continue;
        }

        const deleteItem = menuItems.find(item => {
            const t = (item.innerText || "").toLowerCase();
            return t.includes("delete") || t.includes("刪除");
        });

        if (deleteItem) {
            deleteItem.click();
            await sleep(1000);
            const dialogButtons = Array.from(document.querySelectorAll('mat-dialog-container button'));
            const confirmBtn = dialogButtons.find(b => {
                const t = (b.innerText || "").toLowerCase();
                return t.includes("delete") || t.includes("刪除") || t.includes("confirm");
            });

            if (confirmBtn) {
                confirmBtn.click();
                deletedCount++;
                await sleep(1500);
            } else {
                document.body.click();
                ignoredButtons.add(targetBtn);
            }
        } else {
            document.body.click();
            await sleep(300);
            ignoredButtons.add(targetBtn);
        }
    }
    log += `Notes Deleted: ${deletedCount}\n`;

    // --- 2. DELETE CHECKED SOURCES (ROW HEURISTIC) ---
    // Problem: 'more_vert' text not found in source list.
    // Solution: For each CHECKED checkbox, find the RIGHT-MOST button on that same row.
    await sleep(800);

    const sourcePanelWidthLimit = window.innerWidth * 0.6; // Allow a bit wider search
    let deleteCount = 0;
    const maxToDelete = 20;

    // Scan for Checked Checkboxes
    const allCheckboxes = querySelectorAllDeep('mat-checkbox');
    const checkedBoxes = allCheckboxes.filter(cb => {
        // Must be checked
        const isChecked = (cb.getAttribute('aria-checked') === 'true') ||
            cb.classList.contains('mat-mdc-checkbox-checked') ||
            cb.classList.contains('mat-checkbox-checked');
        if (!isChecked) return false;

        // Must be visible
        const r = cb.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;

        // Exclude "Select All" header (usually at very top, or check label)
        const label = (cb.getAttribute('aria-label') || cb.innerText || "").toLowerCase();
        if (label.includes("select all") || label.includes("選取所有")) return false;

        return true;
    });

    if (checkedBoxes.length === 0) {
        log += "No checked sources found.\n";
        return log;
    }

    log += `Found ${checkedBoxes.length} checked items. Processing...\n`;

    // Process one by one (re-querying implies we'd need a loop, but let's try strict iteration first)
    // Note: Deleting an item shifts rows. It's safer to delete one, then break and let the user re-run?
    // Or we try to be smart. Let's try to delete up to 20.

    // We need to re-find buttons inside the loop because the DOM might update/detach.
    // But "checkedBoxes" are static elements references.

    // Let's use a dynamic loop
    let sourceSafeguard = 0;
    while (sourceSafeguard < maxToDelete) {
        sourceSafeguard++;

        // re-find ONE checked box
        const currentCheckboxes = querySelectorAllDeep('mat-checkbox').filter(cb => {
            const isChecked = (cb.getAttribute('aria-checked') === 'true') ||
                cb.classList.contains('mat-mdc-checkbox-checked') ||
                cb.classList.contains('mat-checkbox-checked');
            // Exclude select all check
            const label = (cb.getAttribute('aria-label') || cb.innerText || "").toLowerCase();
            if (label.includes("select all") || label.includes("選取所有")) return false;
            return isChecked && cb.getBoundingClientRect().width > 0;
        });

        if (currentCheckboxes.length === 0) {
            if (sourceSafeguard === 1) log += "No checked items remaining.\n";
            else log += "Finished deleting.\n";
            break;
        }

        const targetCheckbox = currentCheckboxes[0];
        const cbRect = targetCheckbox.getBoundingClientRect();
        const cbMidY = cbRect.top + (cbRect.height / 2);

        // Find ALL buttons/icons in the left panel (+/- row height)
        const rowCandidates = querySelectorAllDeep('button, [role="button"], mat-icon, span.material-symbols-outlined').filter(el => {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.left > sourcePanelWidthLimit) return false;

            // Same Row? (+/- 15px from checkbox center)
            return Math.abs((r.top + r.height / 2) - cbMidY) <= 20;
        });

        if (rowCandidates.length === 0) {
            log += "Checked item found, but no buttons on its row.\n";
            // Uncheck it to avoid loop? Or just break
            targetCheckbox.click();
            break;
        }

        // Sort by LEFT (Ascending) -> The last one is the Right-Most
        rowCandidates.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
        let menuBtn = rowCandidates[rowCandidates.length - 1]; // Right-Most

        // If the right-most is the checkbox itself (unlikely if we filtered for buttons?), verify
        if (menuBtn === targetCheckbox || menuBtn.contains(targetCheckbox)) {
            // Try previous
            if (rowCandidates.length > 1) menuBtn = rowCandidates[rowCandidates.length - 2];
        }

        // Ensure it's a clickable button, not just an icon
        if (menuBtn.tagName.toLowerCase() === 'mat-icon' || menuBtn.tagName.toLowerCase() === 'span') {
            const parent = menuBtn.closest('button') || menuBtn.closest('[role="button"]');
            if (parent) menuBtn = parent;
        }

        // log += `Clicking menu button for row (Y=${Math.round(cbMidY)})...\n`;

        // OPEN MENU
        menuBtn.click();
        await sleep(1000);

        // FIND DELETE OPTION
        const menuItems = querySelectorAllDeep('[role="menuitem"], .mat-mdc-menu-item');
        const deleteOption = menuItems.find(item => {
            const t = (item.innerText || "").toLowerCase().replace(/\s/g, '');
            // Safety filter
            if (t.includes("chat") || t.includes("history")) return false;
            return t.includes("移除來源") || t.includes("removesource") || t.includes("delete") || t.includes("刪除");
        });

        if (deleteOption) {
            // Robust Click Loop: Keep clicking until menu disappears
            let menuClosed = false;
            let clickAttempts = 0;
            while (!menuClosed && clickAttempts < 3) {
                clickAttempts++;
                // function simulateClick(el) {
                //    const opts = { bubbles: true, cancelable: true, view: window, composed: true };
                //    el.dispatchEvent(new MouseEvent('mousedown', opts));
                //    el.dispatchEvent(new MouseEvent('mouseup', opts));
                //    el.click();
                // }
                // simulateClick(deleteOption);

                // Standard click often works best if element is correct. 
                // Try clicking the text child if possible for better hit?
                deleteOption.click();

                await sleep(500);
                // Check if menu item is still in DOM
                if (!document.body.contains(deleteOption) || deleteOption.getBoundingClientRect().width === 0) {
                    menuClosed = true;
                } else {
                    // Try simulating events if simple click failed
                    const opts = { bubbles: true, cancelable: true, view: window, composed: true };
                    deleteOption.dispatchEvent(new MouseEvent('mousedown', opts));
                    deleteOption.dispatchEvent(new MouseEvent('mouseup', opts));
                }
            }

            if (!menuClosed) {
                log += "Failed to click 'Delete' option (Menu stuck open).\n";
                document.body.click(); // Force close
                // targetCheckbox.click(); // Uncheck to skip?
                break;
            }

            // Find Confirm
            let confirmBtn = null;
            let attempts = 0;
            while (!confirmBtn && attempts < 8) {
                await sleep(400);
                const dialogButtons = querySelectorAllDeep('mat-dialog-container button');
                confirmBtn = dialogButtons.find(b => {
                    const t = (b.innerText || "").toLowerCase();
                    return t.includes("delete") || t.includes("刪除") || t.includes("confirm") || t.includes("移除") || t.includes("確定");
                });
                attempts++;
            }

            if (confirmBtn) {
                confirmBtn.click();
                deleteCount++;
                await sleep(1500); // Wait for deletion
            } else {
                log += "Confirm dialog missing.\n";
                document.body.click();
                break;
            }
        } else {
            // No delete option?
            // Maybe we clicked the wrong button?
            log += "No 'Delete' option in menu. (Wrong button clicked?)\n";
            document.body.click();
            // Uncheck this box so we don't loop forever
            targetCheckbox.click();
        }

        await sleep(500); // Cool down before next
    }

    if (deleteCount > 0) log += `Deleted ${deleteCount} checked sources.\n`;

    return log;
}

// ----------------------------------------------------------------------
// ACTION: SAVE CHAT TO NOTES
// ----------------------------------------------------------------------
async function triggerSaveChatToNotes() {
    function sleep(ms) { return new Promise(d => setTimeout(d, ms)); }
    function querySelectorAllDeep(selector, root = document) {
        let results = Array.from(root.querySelectorAll(selector));
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, null, false);
        let node;
        while (node = walker.nextNode()) {
            if (node.shadowRoot) { results = results.concat(querySelectorAllDeep(selector, node.shadowRoot)); }
        }
        return results;
    }

    // 1. Find all "Save to Note" type buttons
    // The key is looking for the text "儲存至記事" (Save to Note)
    const allButtons = querySelectorAllDeep('button, [role="button"]');

    // Filter for buttons that contain the specific text
    const saveButtons = allButtons.filter(btn => {
        const text = (btn.innerText || "").toLowerCase();
        const label = (btn.getAttribute('aria-label') || "").toLowerCase();
        return text.includes("儲存至記事") || label.includes("儲存至記事") ||
            text.includes("save to note") || label.includes("save to note");
    });

    if (saveButtons.length === 0) {
        return "No 'Save to Note' buttons found.";
    }

    let count = 0;
    for (const btn of saveButtons) {
        // Double check it hasn't been clicked or changed state (often text changes to "Saved" or icon changes)
        // For now, we assume if it still has that text, it needs clicking.

        // Ensure visibility
        btn.scrollIntoView({ block: "center", inline: "center" });
        await sleep(300); // Wait for scroll

        try {
            btn.click();
            count++;
            // Small pause between clicks to be polite to the UI
            await sleep(800);
        } catch (e) {
            console.error("Failed to click button", e);
        }
    }

    return `Clicked ${count} 'Save to Note' buttons.`;
}
