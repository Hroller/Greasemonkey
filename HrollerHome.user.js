// ==UserScript==
// @name         YouTube Home – Hide Shorts + Breaking News
// @namespace    https://github.com/Hroller/Greasemonkey
// @version      1.3
// @description  Home feed only. Hides Shorts, "Breaking news" and "YouTube featured" promo sections (such as NFL Sunday Ticket), plus any single Shorts mixed in with regular videos.
// @author       Hroller
// @license      GPL-3.0
// @match        https://www.youtube.com/*
// @run-at       document-end
// @grant        none
// @updateURL    https://raw.githubusercontent.com/Hroller/Greasemonkey/main/HrollerHome.user.js
// @downloadURL  https://raw.githubusercontent.com/Hroller/Greasemonkey/main/HrollerHome.user.js
// ==/UserScript==


(function() {
    'use strict';

    // Section headings to hide, lowercase. Add more here if you like, e.g. 'top news'.
    const HIDDEN_SECTIONS = ['shorts', 'breaking news'];

    // Hide any section carrying YouTube's "YouTube featured" promo label, whatever it's advertising
    const HIDE_FEATURED = true;

    // Hiding only applies while html.hroller-home is set, which is only on the Home page
    const style = document.createElement('style');
    style.id = 'hroller-home-style';
    style.textContent = 'html.hroller-home .hroller-home-hidden { display: none !important; }';
    document.documentElement.appendChild(style);

    function isHomePage() {
        return location.pathname === '/';
    }

    function hasHiddenHeading(section) {
        return Array.from(section.querySelectorAll('#title, h2, h2 span'))
            .some(el => HIDDEN_SECTIONS.includes((el.textContent || '').trim().toLowerCase()));
    }

    // Looks for the label in the section's header only, not in the video cards
    function isFeatured(section) {
        return Array.from(section.querySelectorAll('*')).some(el =>
            el.childElementCount === 0 &&
            (el.textContent || '').trim().toLowerCase() === 'youtube featured' &&
            !el.closest('ytd-rich-item-renderer'));
    }

    // True if it links to Shorts and to no regular videos
    function isOnlyShorts(el) {
        return !!el.querySelector('a[href^="/shorts/"]') && !el.querySelector('a[href^="/watch"]');
    }

    function clean() {
        document.querySelectorAll('ytd-rich-section-renderer').forEach(section => {
            const hide = hasHiddenHeading(section) ||
                (HIDE_FEATURED && isFeatured(section)) ||
                !!section.querySelector('ytd-rich-shelf-renderer[is-shorts]') ||
                isOnlyShorts(section);
            section.classList.toggle('hroller-home-hidden', hide);
        });
        document.querySelectorAll('ytd-rich-item-renderer').forEach(item => {
            item.classList.toggle('hroller-home-hidden', isOnlyShorts(item));
        });
    }

    // YouTube loads content late and as you scroll, so re-check shortly after the page changes
    let pending = false;
    function update() {
        if (pending) return;
        pending = true;
        setTimeout(() => {
            pending = false;
            const on = isHomePage();
            document.documentElement.classList.toggle('hroller-home', on);
            if (on) clean();
        }, 150);
    }

    new MutationObserver(update).observe(document.documentElement, { childList: true, subtree: true });
    window.addEventListener('yt-navigate-finish', update);
    update();
})();
