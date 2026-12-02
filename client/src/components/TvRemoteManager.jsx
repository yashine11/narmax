import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { initTvMode } from '../lib/tvMode.js';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isElementVisible(el) {
  if (!el || typeof el.getBoundingClientRect !== 'function') return false;
  if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') return false;
  if (el.closest('[aria-hidden="true"]')) return false;

  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }

  const rect = el.getBoundingClientRect();
  return rect.width > 1 && rect.height > 1;
}

function getActiveScope() {
  const introGate = document.getElementById('intro-profile-gate');
  if (introGate && isElementVisible(introGate)) return introGate;

  const modal = document.querySelector('[aria-modal="true"], [role="dialog"]');
  if (modal && isElementVisible(modal)) return modal;

  return document.body;
}

function findNextFocusable(currentEl, direction) {
  const scope = getActiveScope();
  const candidates = Array.from(scope.querySelectorAll(FOCUSABLE_SELECTOR)).filter(isElementVisible);
  if (candidates.length === 0) return null;

  if (!currentEl || !scope.contains(currentEl) || currentEl === document.body) {
    return candidates[0];
  }

  const from = currentEl.getBoundingClientRect();
  const cx = from.left + from.width / 2;
  const cy = from.top + from.height / 2;

  let best = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let i = 0; i < candidates.length; i += 1) {
    const el = candidates[i];
    if (el === currentEl) continue;

    const to = el.getBoundingClientRect();
    const tx = to.left + to.width / 2;
    const ty = to.top + to.height / 2;
    const dx = tx - cx;
    const dy = ty - cy;

    let primary = 0;
    let secondary = 0;

    if (direction === 'ArrowRight') {
      if (dx <= 8) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (direction === 'ArrowLeft') {
      if (dx >= -8) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (direction === 'ArrowDown') {
      if (dy <= 8) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else if (direction === 'ArrowUp') {
      if (dy >= -8) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    // Strongly favor elements aligned along the movement axis (same row for Left/Right)
    const rowMisaligned = (direction === 'ArrowLeft' || direction === 'ArrowRight') && secondary > Math.max(from.height, to.height) * 0.85;
    const score = primary + secondary * (rowMisaligned ? 8 : 2.2);

    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

function safeScrollIntoView(el) {
  if (!el || typeof el.scrollIntoView !== 'function') return;
  try {
    el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
  } catch {
    try {
      el.scrollIntoView(false);
    } catch {
      // Ignore on unsupported legacy WebViews
    }
  }
}

export default function TvRemoteManager() {
  const navigate = useNavigate();

  useEffect(() => {
    initTvMode();

    const onKeyDown = (event) => {
      const key = event.key;
      const code = event.keyCode;
      const active = document.activeElement;
      const tag = active?.tagName?.toLowerCase();
      const isTextInput =
        (tag === 'input' && active.type !== 'range' && active.type !== 'checkbox' && active.type !== 'radio' && active.type !== 'button' && active.type !== 'submit') ||
        tag === 'textarea';

      // Samsung Tizen Back (10009), LG webOS Back (461), BrowserBack
      if (code === 10009 || code === 461 || key === 'BrowserBack') {
        event.preventDefault();
        if (window.history.length > 1) {
          navigate(-1);
        } else {
          navigate('/');
        }
        return;
      }

      if (key !== 'ArrowUp' && key !== 'ArrowDown' && key !== 'ArrowLeft' && key !== 'ArrowRight') {
        return;
      }

      // Let text inputs edit cursor horizontally, and sliders adjust horizontally
      if (isTextInput && (key === 'ArrowLeft' || key === 'ArrowRight')) {
        return;
      }
      if (tag === 'input' && active.type === 'range' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
        return;
      }
      // Let open select dropdowns handle Up/Down natively
      if (tag === 'select' && (key === 'ArrowUp' || key === 'ArrowDown')) {
        return;
      }

      if (event.defaultPrevented) return;

      const next = findNextFocusable(active, key);
      if (next) {
        event.preventDefault();
        try {
          next.focus({ preventScroll: true });
        } catch {
          next.focus();
        }
        safeScrollIntoView(next);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  return null;
}
