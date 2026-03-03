// ==UserScript==
// @name         AutoSwitch to following and remove for you table
// @namespace    https://x.com/
// @version      1.1
// @description  Auto-switch to "Following" tab on X home, hide "For you", with retries + debug
// @match        *://x.com/home*
// @match        *://mobile.x.com/home*
// @match        *://twitter.com/home*
// @run-at       document-idle
// @grant        window.onurlchange
// @noframes
// ==/UserScript==

(function () {
    'use strict';

    // -------- CONFIG --------
    const DEBUG = true;
    const LOG_PREFIX = '[MyHomeIsFollowing]';

    const MAX_RETRIES = 5;
    const RETRY_DELAY_MS = 800;

    const FOLLOWING_LABELS = ['following', 'siguiendo'];
    const FOR_YOU_LABELS = ['for you', 'para ti'];

    // -------- STATE --------
    let retries = 0;
    let clicked = false;

    function log(...args) {
        if (DEBUG) console.log(LOG_PREFIX, ...args);
    }

    function warn(...args) {
        if (DEBUG) console.warn(LOG_PREFIX, ...args);
    }

    function normalize(text) {
        return (text ?? '').trim().toLowerCase();
    }

    // -------- CORE SELECTORS (based on real HTML structure) --------

    function getHomeTabList() {
        // X uses role="tablist" for the Following / For You switcher
        return document.querySelector('div[role="tablist"]');
    }

    function getTabs() {
        const tabList = getHomeTabList();
        if (!tabList) return [];
        return Array.from(tabList.querySelectorAll('[role="tab"]'));
    }

    function hideForYouTab() {
        const tabs = getTabs();
        log('Tabs detected:', tabs.length);

        let hidden = 0;

        for (const tab of tabs) {
            const label = normalize(tab.textContent) || normalize(tab.getAttribute('aria-label'));
            if (!label) continue;

            if (FOR_YOU_LABELS.some(l => label.includes(l))) {
                tab.style.display = 'none';
                hidden++;
                log('Hid For You tab:', label);
            }
        }

        if (hidden === 0) {
            log('No For You tab found (structure may have changed).');
        }
    }

    function clickFollowingTab() {
        const tabs = getTabs();
        log('Attempting click. Tabs:', tabs.length);

        for (const tab of tabs) {
            const label = normalize(tab.textContent) || normalize(tab.getAttribute('aria-label'));
            if (!label) continue;

            const isFollowing = FOLLOWING_LABELS.some(l => label.includes(l));
            if (!isFollowing) continue;

            const selected = tab.getAttribute('aria-selected');
            log('Found Following candidate:', label, 'selected=', selected);

            if (selected === 'true') {
                log('Already on Following.');
                clicked = true;
                return true;
            }

            tab.click();
            log('Clicked Following tab.');
            clicked = true;
            return true;
        }

        log('Following tab not found this pass.');
        return false;
    }

    function attemptSwitch(reason) {
        if (clicked) return;

        log('Attempt switch. Reason:', reason, 'Retry:', retries);

        hideForYouTab();

        if (clickFollowingTab()) {
            log('Success. Disconnecting observer.');
            observer.disconnect();
            return;
        }

        if (retries < MAX_RETRIES) {
            retries++;
            setTimeout(() => attemptSwitch('retry'), RETRY_DELAY_MS);
        } else {
            warn('Max retries reached. Stopping.');
            observer.disconnect();
        }
    }

    const observer = new MutationObserver(() => {
        attemptSwitch('mutation');
    });

    log('Starting observer.');
    observer.observe(document.body, {
        subtree: true,
        childList: true,
    });

    // Initial attempt
    attemptSwitch('init');
})();
