/* ==========================================================================
   AMBRA — Modern Fire Dining
   Vanilla JavaScript. Each feature is an independent init function.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- Helpers ---------- */
  var $ = function (selector, scope) { return (scope || document).querySelector(selector); };
  var $$ = function (selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); };
  var prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasObserver = 'IntersectionObserver' in window;
  var toastTimer = null;

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  /** Parse a "YYYY-MM-DD" string as a local date (avoids UTC off-by-one). */
  function parseLocalDate(value) {
    if (!value) return null;
    var parts = value.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    var d = new Date(parts[0], parts[1] - 1, parts[2]);
    return isNaN(d.getTime()) ? null : d;
  }

  function toISODate(date) {
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  /** Format "19:30" as "7:30 PM". */
  function formatTime(value) {
    var parts = value.split(':').map(Number);
    var h = parts[0], m = parts[1];
    var suffix = h >= 12 ? 'PM' : 'AM';
    return ((h + 11) % 12 + 1) + ':' + pad(m) + ' ' + suffix;
  }

  function showToast(message) {
    var toast = $('#toast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 3200);
  }

  function copyText(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onDone, function () { fallbackCopy(text, onDone); });
    } else {
      fallbackCopy(text, onDone);
    }
  }

  function fallbackCopy(text, onDone) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* no-op */ }
    document.body.removeChild(ta);
    if (onDone) onDone();
  }

  /* ---------- Page load: lift the curtain, start hero entrance ---------- */
  function initPageLoad() {
    var reveal = function () { document.body.classList.add('is-loaded'); };
    if (prefersReducedMotion) { reveal(); return; }
    if (document.readyState === 'complete') {
      requestAnimationFrame(reveal);
    } else {
      window.addEventListener('load', function () { requestAnimationFrame(reveal); });
      setTimeout(reveal, 1800);
    }
  }

  /* ---------- Image fallback: never show a broken-image icon ---------- */
  function initImageFallback() {
    function markBroken(img) {
      var wrap = img.closest('.media');
      if (wrap) wrap.classList.add('is-broken');
    }
    $$('.media img').forEach(function (img) {
      if (img.complete && img.naturalWidth === 0 && img.currentSrc) markBroken(img);
      img.addEventListener('error', function () { markBroken(img); });
    });
  }

  /* ---------- Live service status for today ---------- */
  function initServiceStatus() {
    var day = new Date().getDay();
    var isClosed = day === 1;
    var label = 'Open Tonight · 17:30 – 22:00';
    if (isClosed) label = 'Closed Mondays · Opens Tue 17:30';
    else if (day === 5 || day === 6) label = 'Open Tonight · 17:30 – 23:00';
    else if (day === 0) label = 'Sunday Service · 12:30 – 21:00';

    var heroService = $('#heroService');
    if (heroService) {
      var dot = $('.status-dot', heroService);
      var span = $('span:last-child', heroService);
      if (dot) dot.classList.toggle('is-closed', isClosed);
      if (span) span.textContent = label;
    }

    var resStatus = $('#reserveServiceStatus');
    if (resStatus) {
      resStatus.innerHTML = '<span class="status-dot' + (isClosed ? ' is-closed' : '') + '" aria-hidden="true"></span><span>' + label + '</span>';
    }
  }

  /* ---------- Sticky header, scroll progress & subtle parallax ---------- */
  function initScrollEffects() {
    var header = $('#siteHeader');
    var progress = $('#scrollProgress');
    var parallaxEls = prefersReducedMotion ? [] : $$('[data-parallax]');
    var ticking = false;

    function update() {
      var y = window.scrollY;
      if (header) header.classList.toggle('is-scrolled', y > 40);

      if (progress) {
        var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        var ratio = maxScroll > 0 ? Math.min(1, Math.max(0, y / maxScroll)) : 0;
        progress.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
      }

      if (parallaxEls.length) {
        var vh = window.innerHeight;
        parallaxEls.forEach(function (el) {
          var speed = parseFloat(el.dataset.parallax || '0');
          var rect = el.getBoundingClientRect();
          if (rect.bottom < -120 || rect.top > vh + 120) return;
          var offset = (rect.top + rect.height * 0.5 - vh * 0.5) * speed;
          el.style.transform = 'translate3d(0, ' + offset.toFixed(1) + 'px, 0)';
        });
      }
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ---------- Nav: animated indicator + active section ---------- */
  function initNavIndicator() {
    var nav = $('#primaryNav');
    if (!nav) return;
    var indicator = $('.nav__indicator', nav);
    var links = $$('[data-nav]', nav);
    var current = null;

    function moveIndicator(link) {
      if (!link || !indicator || nav.offsetParent === null) return;
      var navRect = nav.getBoundingClientRect();
      var rect = link.getBoundingClientRect();
      indicator.style.width = rect.width + 'px';
      indicator.style.transform = 'translateX(' + (rect.left - navRect.left) + 'px)';
      indicator.classList.add('is-visible');
    }

    function setActive(key) {
      var link = links.filter(function (l) { return l.dataset.nav === key; })[0] || null;
      current = link;
      links.forEach(function (l) {
        var on = l === link;
        l.classList.toggle('is-active', on);
        if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
      });
      if (link) moveIndicator(link); else if (indicator) indicator.classList.remove('is-visible');
    }

    var sectionMap = {
      home: 'home', story: 'story', signature: 'menu', menu: 'menu',
      experience: 'experience', chef: 'experience', testimonials: 'experience',
      reserve: 'contact', contact: 'contact'
    };

    setActive('home');

    if (hasObserver) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) setActive(sectionMap[entry.target.id]);
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      Object.keys(sectionMap).forEach(function (id) {
        var section = document.getElementById(id);
        if (section) observer.observe(section);
      });
    }

    links.forEach(function (link) {
      link.addEventListener('mouseenter', function () { moveIndicator(link); });
      link.addEventListener('focus', function () { moveIndicator(link); });
      link.addEventListener('mouseleave', function () { moveIndicator(current); });
      link.addEventListener('blur', function () { moveIndicator(current); });
    });

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { moveIndicator(current); }, 80);
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { moveIndicator(current); });
    }
  }

  /* ---------- Mobile menu ---------- */
  function initMobileMenu() {
    var burger = $('#burger');
    var menu = $('#mobileMenu');
    if (!burger || !menu) return;
    var focusables = $$('a', menu);

    function setOpen(open) {
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
      document.body.classList.toggle('is-locked', open);
      if (open && focusables[0]) {
        setTimeout(function () { focusables[0].focus({ preventScroll: true }); }, 350);
      }
    }
    function isOpen() { return menu.classList.contains('is-open'); }

    burger.addEventListener('click', function () { setOpen(!isOpen()); });

    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (!isOpen()) return;
      if (e.key === 'Escape') { setOpen(false); burger.focus(); return; }
      if (e.key === 'Tab') {
        var items = focusables.concat([burger]);
        var first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    window.matchMedia('(min-width: 901px)').addEventListener('change', function (mq) {
      if (mq.matches && isOpen()) setOpen(false);
    });
  }

  /* ---------- Scroll-triggered reveals ---------- */
  function initReveal() {
    var items = $$('.reveal, .reveal-img');
    if (!items.length) return;
    if (!hasObserver || prefersReducedMotion) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }

    function showEl(el) {
      if (el.classList.contains('is-visible')) return;
      var delay = parseInt(el.dataset.delay || '0', 10);
      if (delay) el.style.transitionDelay = delay + 'ms';
      el.classList.add('is-visible');
    }

    var observer = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        showEl(entry.target);
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.01, rootMargin: '140px 0px 140px 0px' });
    items.forEach(function (el) { observer.observe(el); });

    function sweepVisible() {
      var vh = window.innerHeight + 160;
      items.forEach(function (el) {
        if (el.classList.contains('is-visible')) return;
        if (el.getBoundingClientRect().top <= vh) {
          showEl(el);
          observer.unobserve(el);
        }
      });
    }

    window.addEventListener('scroll', sweepVisible, { passive: true });
    setTimeout(sweepVisible, 350);
  }

  /* ---------- Chef stat counters ---------- */
  function initStatCounters() {
    var stats = $$('[data-count]');
    if (!stats.length || prefersReducedMotion || !hasObserver) return;

    function animateValue(el) {
      var target = parseInt(el.dataset.count, 10);
      var suffix = el.dataset.suffix || '';
      var duration = 900;
      var start = performance.now();

      function tick(now) {
        var progress = Math.min(1, (now - start) / duration);
        var eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(target * eased) + suffix;
        if (progress < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }

    var observer = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        animateValue(entry.target);
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.6 });

    stats.forEach(function (el) { observer.observe(el); });
  }

  /* ---------- Signature dish detail modal ---------- */
  function initDishModal() {
    var modal = $('#dishModal');
    if (!modal) return;
    var dialog = $('.modal__dialog', modal);
    var closeBtn = $('#closeModal');
    var reserveBtn = $('#modalReserve');
    var lastTrigger = null;

    var DISHES = {
      ribeye: {
        eyebrow: 'Signature 01 · The Hearth',
        title: 'Hearth-Charred Ribeye',
        price: '$74',
        desc: 'Bone-in ribeye dry-aged for forty days in our salt-lined cellar, rested directly on white-oak embers for a crisp crust and finished with smoked bone marrow jus, pickled shallot and burnt-leek ash.',
        origin: 'Pasture-raised Black Angus · Fairhaven Valley Farms (38 miles)',
        pairing: '2019 Domaine Jamet Côte-Rôtie — dark olive, cracked pepper & violet.',
        diet: 'Gluten-Free (GF)'
      },
      tagliatelle: {
        eyebrow: 'Signature 02 · Hand-Rolled',
        title: 'Saffron Tagliatelle',
        price: '$38',
        desc: 'Thirty-yolk pasta dough infused with steeped saffron threads, hand-cut each afternoon and emulsified in toasted hazelnut brown butter with wood-roasted chanterelles and 36-month Parmigiano.',
        origin: 'Heritage Red Fife flour & foraged forest chanterelles',
        pairing: '2021 Domaine Labet Jura Savagnin — nutty, saline & lingering.',
        diet: 'Vegetarian (V)'
      },
      seabass: {
        eyebrow: 'Signature 03 · Coast & Coal',
        title: 'Miso-Glazed Sea Bass',
        price: '$58',
        desc: 'Wild line-caught sea bass brushed with house-fermented barley miso, seared skin-down over glowing binchotan charcoal and served with wild fennel pollen and charred citrus beurre blanc.',
        origin: 'Day-boat hook & line catch · North Cove Harbour',
        pairing: '2022 Vincent Dauvissat Chablis 1er Cru — wet stone & Meyer lemon.',
        diet: 'Gluten-Free (GF)'
      },
      torte: {
        eyebrow: 'Signature 04 · Final Ember',
        title: 'Smoked Chocolate Torte',
        price: '$19',
        desc: 'Warm 72% single-origin dark chocolate ganache layered over hazelnut dacquoise, topped with cream cold-smoked over meadow hay, burnt caramel and flaky sea salt.',
        origin: 'Single-estate Ecuadorian cacao & toasted Piedmont hazelnuts',
        pairing: '10-Year Tawny Port or House Smoked Chicory Espresso.',
        diet: 'Vegetarian (V) · Contains tree nuts'
      }
    };

    function openModal(key, trigger) {
      var data = DISHES[key];
      if (!data) return;
      lastTrigger = trigger || null;

      $('#modalEyebrow').innerHTML = '<span class="line"></span>' + data.eyebrow;
      $('#modalTitle').textContent = data.title;
      $('#modalPrice').textContent = data.price;
      $('#modalDesc').textContent = data.desc;
      $('#modalOrigin').textContent = data.origin;
      $('#modalPairing').textContent = data.pairing;
      $('#modalDiet').textContent = data.diet;
      reserveBtn.dataset.dishTitle = data.title;

      modal.hidden = false;
      document.body.classList.add('is-locked');
      if (closeBtn) closeBtn.focus();
    }

    function closeModal() {
      if (modal.hidden) return;
      modal.hidden = true;
      document.body.classList.remove('is-locked');
      if (lastTrigger) lastTrigger.focus();
    }

    $$('.dish__trigger').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openModal(btn.dataset.dish, btn);
      });
    });

    $$('[data-close-modal], #closeModal', modal).forEach(function (el) {
      el.addEventListener('click', closeModal);
    });

    if (reserveBtn) {
      reserveBtn.addEventListener('click', function () {
        var title = reserveBtn.dataset.dishTitle;
        var notes = $('#resNotes');
        if (notes && title) {
          notes.value = 'Course request: ' + title;
        }
        closeModal();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') { closeModal(); return; }
      if (e.key === 'Tab') {
        var focusables = $$('button, a[href]', dialog);
        var first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ---------- Menu category tabs + dietary filters ---------- */
  function initMenuTabs() {
    var tabs = $$('.tab');
    var panels = $$('.panel');
    var filterWrap = $('#menuFilters');
    var filterChips = $$('.chip', filterWrap || document);
    var emptyNotice = $('#menuEmpty');
    var currentFilter = 'all';
    if (!tabs.length) return;

    function applyFilter() {
      var activePanel = panels.filter(function (p) { return !p.hidden; })[0];
      if (!activePanel) return;

      var isTasting = activePanel.id === 'panel-tasting';
      if (filterWrap) filterWrap.classList.toggle('is-disabled', isTasting);
      filterChips.forEach(function (c) { c.disabled = isTasting; });

      if (isTasting) {
        if (emptyNotice) emptyNotice.hidden = true;
        return;
      }

      var items = $$('.menu-list > li', activePanel);
      var visibleCount = 0;
      items.forEach(function (li) {
        var diet = (li.dataset.diet || '').split(/\s+/);
        var match = currentFilter === 'all' || diet.indexOf(currentFilter) !== -1;
        li.hidden = !match;
        if (match) visibleCount++;
      });

      if (emptyNotice) emptyNotice.hidden = visibleCount > 0;
    }

    function activate(tab, setFocus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach(function (p) {
        var on = p.id === tab.getAttribute('aria-controls');
        p.classList.toggle('is-active', on);
        p.hidden = !on;
      });
      applyFilter();
      if (setFocus) tab.focus();
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () { activate(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = tabs[(index + 1) % tabs.length];
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = tabs[(index - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') next = tabs[0];
        if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); activate(next, true); }
      });
    });

    filterChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        currentFilter = chip.dataset.filter || 'all';
        filterChips.forEach(function (c) {
          var on = c === chip;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-pressed', String(on));
        });
        applyFilter();
      });
    });

    applyFilter();
  }

  /* ---------- Reservation form ---------- */
  function initReservationForm() {
    var form = $('#reservationForm');
    var confirmation = $('#confirmation');
    if (!form || !confirmation) return;

    var dateInput = $('#resDate');
    var timeSelect = $('#resTime');
    var guestsSelect = $('#resGuests');
    var seatingSelect = $('#resSeating');
    var nameInput = $('#resName');
    var emailInput = $('#resEmail');
    var notesInput = $('#resNotes');
    var quickDatesWrap = $('#quickDates');

    var CLOSED_DAY = 1; // Monday
    var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var maxDate = new Date(today);
    maxDate.setDate(maxDate.getDate() + 30);
    dateInput.min = toISODate(today);
    dateInput.max = toISODate(maxDate);

    function buildQuickDates() {
      if (!quickDatesWrap) return;
      quickDatesWrap.innerHTML = '';
      var added = 0;
      var offset = 0;
      var weekdayFmt = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
      var dayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

      while (added < 3 && offset < 10) {
        var d = new Date(today);
        d.setDate(d.getDate() + offset);
        if (d.getDay() !== CLOSED_DAY) {
          var iso = toISODate(d);
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'quick-date';
          btn.dataset.date = iso;
          if (offset === 0) btn.textContent = 'Tonight';
          else if (offset === 1) btn.textContent = 'Tomorrow · ' + weekdayFmt.format(d);
          else btn.textContent = weekdayFmt.format(d) + ' · ' + dayFmt.format(d);
          quickDatesWrap.appendChild(btn);
          added++;
        }
        offset++;
      }

      quickDatesWrap.addEventListener('click', function (e) {
        var btn = e.target.closest('.quick-date');
        if (!btn) return;
        dateInput.value = btn.dataset.date;
        syncQuickDateChips();
        buildTimeSlots(parseLocalDate(dateInput.value));
        validators.date();
      });
    }

    function syncQuickDateChips() {
      if (!quickDatesWrap) return;
      $$('.quick-date', quickDatesWrap).forEach(function (btn) {
        btn.classList.toggle('is-active', btn.dataset.date === dateInput.value);
      });
    }

    /** Build the time slots available for a given date. */
    function buildTimeSlots(date) {
      var previous = timeSelect.value;
      var day = date ? date.getDay() : null;
      var start = 17.5, end = 21.5;
      if (day === 5 || day === 6) end = 22.5;
      if (day === 0) { start = 12.5; end = 20; }

      timeSelect.innerHTML = '<option value="">Select a time</option>';
      for (var t = start; t <= end; t += 0.5) {
        var h = Math.floor(t);
        var m = t % 1 ? 30 : 0;
        var value = pad(h) + ':' + pad(m);
        var option = document.createElement('option');
        option.value = value;
        option.textContent = formatTime(value);
        timeSelect.appendChild(option);
      }
      if (previous && $('option[value="' + previous + '"]', timeSelect)) timeSelect.value = previous;
    }

    function setError(input, message) {
      var error = $('#err-' + input.name);
      if (error) error.textContent = message || '';
      if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      return !message;
    }

    var validators = {
      date: function () {
        var value = dateInput.value;
        if (!value) return setError(dateInput, 'Please choose a date.');
        var date = parseLocalDate(value);
        if (!date) return setError(dateInput, 'Please enter a valid date.');
        if (date < today) return setError(dateInput, 'Please choose today or a future date.');
        if (date > maxDate) return setError(dateInput, 'Tables open 30 days in advance.');
        if (date.getDay() === CLOSED_DAY) return setError(dateInput, 'We are closed on Mondays.');
        return setError(dateInput, '');
      },
      time: function () {
        if (!timeSelect.value) return setError(timeSelect, 'Please select a time.');
        return setError(timeSelect, '');
      },
      guests: function () {
        if (!guestsSelect.value) return setError(guestsSelect, 'Please select the number of guests.');
        return setError(guestsSelect, '');
      },
      name: function () {
        var value = nameInput.value.trim();
        if (value.length < 2) return setError(nameInput, 'Please enter your full name.');
        return setError(nameInput, '');
      },
      email: function () {
        var value = emailInput.value.trim();
        if (!value) return setError(emailInput, 'Please enter your email address.');
        if (!emailPattern.test(value)) return setError(emailInput, 'Please enter a valid email address.');
        return setError(emailInput, '');
      }
    };

    var fields = { date: dateInput, time: timeSelect, guests: guestsSelect, name: nameInput, email: emailInput };

    Object.keys(fields).forEach(function (key) {
      var el = fields[key];
      el.addEventListener('blur', function () { validators[key](); });
      var liveEvent = el.tagName === 'SELECT' || el.type === 'date' ? 'change' : 'input';
      el.addEventListener(liveEvent, function () {
        if (el.getAttribute('aria-invalid') === 'true') validators[key]();
      });
    });

    dateInput.addEventListener('change', function () {
      var date = parseLocalDate(dateInput.value);
      syncQuickDateChips();
      buildTimeSlots(date);
      if (timeSelect.getAttribute('aria-invalid') === 'true' && timeSelect.value) validators.time();
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstInvalid = null;
      Object.keys(fields).forEach(function (key) {
        var ok = validators[key]();
        if (!ok && !firstInvalid) firstInvalid = fields[key];
      });
      if (firstInvalid) { firstInvalid.focus(); return; }
      showConfirmation();
    });

    var lastSummaryText = '';

    function showConfirmation() {
      var date = parseLocalDate(dateInput.value);
      var formattedDate = new Intl.DateTimeFormat('en-GB', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
      }).format(date);
      var guests = parseInt(guestsSelect.value, 10);
      var guestText = guests + (guests === 1 ? ' guest' : ' guests');
      var seatingText = seatingSelect ? seatingSelect.value : 'Main Dining Room';
      var notesText = notesInput ? notesInput.value.trim() : '';
      var refCode = 'AMB-' + String(Math.floor(1000 + Math.random() * 9000));

      $('#confRef').textContent = refCode;
      $('#confName').textContent = nameInput.value.trim().split(/\s+/)[0];
      $('#confDate').textContent = formattedDate;
      $('#confTime').textContent = formatTime(timeSelect.value);
      $('#confGuests').textContent = guestText;
      $('#confSeating').textContent = seatingText;
      $('#confEmail').textContent = emailInput.value.trim();

      var notesWrap = $('#confNotesWrap');
      var notesOut = $('#confNotes');
      if (notesWrap && notesOut) {
        notesWrap.hidden = !notesText;
        notesOut.textContent = notesText;
      }

      lastSummaryText = [
        'Ambra Reservation Request (' + refCode + ')',
        'Guest: ' + nameInput.value.trim(),
        'Date: ' + formattedDate + ' at ' + formatTime(timeSelect.value),
        'Party: ' + guestText + ' — ' + seatingText,
        notesText ? 'Notes: ' + notesText : null
      ].filter(Boolean).join('\n');

      form.hidden = true;
      confirmation.hidden = false;
      confirmation.focus({ preventScroll: false });
    }

    var copyBtn = $('#copySummary');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        if (!lastSummaryText) return;
        copyText(lastSummaryText, function () {
          var label = $('span', copyBtn);
          if (label) label.textContent = 'Copied';
          showToast('Reservation summary copied to clipboard.');
          setTimeout(function () { if (label) label.textContent = 'Copy summary'; }, 2200);
        });
      });
    }

    $('#resetForm').addEventListener('click', function () {
      form.reset();
      syncQuickDateChips();
      Object.keys(fields).forEach(function (key) { setError(fields[key], ''); });
      buildTimeSlots(null);
      confirmation.hidden = true;
      form.hidden = false;
      dateInput.focus();
    });

    buildQuickDates();
    buildTimeSlots(null);
  }

  /* ---------- Interactive map landmarks & copy address ---------- */
  function initContact() {
    var landmarks = $$('.map__landmark');
    var titleEl = $('#mapPinTitle');
    var descEl = $('#mapPinDesc');

    var PINS = {
      ambra: {
        title: 'Ambra · 14 Cinder Row',
        desc: 'Main hearth entrance beside the timber archway.'
      },
      tram: {
        title: 'Halden Streetcar Stop · 3 min walk',
        desc: 'Lines 2 & 5 stop at the corner of Cinder Row & Market St.'
      },
      valet: {
        title: 'Foundry Valet Garage · 1 min walk',
        desc: 'Complimentary evening valet for tasting menu guests from 17:30.'
      }
    };

    function selectPin(pin) {
      var data = PINS[pin.dataset.pin];
      if (!data) return;
      landmarks.forEach(function (el) { el.classList.toggle('is-active', el === pin); });
      if (titleEl) titleEl.textContent = data.title;
      if (descEl) descEl.textContent = data.desc;
    }

    landmarks.forEach(function (pin) {
      pin.addEventListener('click', function () { selectPin(pin); });
      pin.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectPin(pin);
        }
      });
    });

    var copyAddrBtn = $('#copyAddress');
    if (copyAddrBtn) {
      copyAddrBtn.addEventListener('click', function () {
        copyText('Ambra, 14 Cinder Row, Halden Quarter, Fairhaven, 00000', function () {
          var label = $('span', copyAddrBtn);
          copyAddrBtn.classList.add('is-copied');
          if (label) label.textContent = 'Copied';
          showToast('Address copied to clipboard.');
          setTimeout(function () {
            copyAddrBtn.classList.remove('is-copied');
            if (label) label.textContent = 'Copy address';
          }, 2200);
        });
      });
    }
  }

  /* ---------- Placeholder social links feedback ---------- */
  function initPlaceholderLinks() {
    $$('a[href="#"]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var social = link.dataset.social;
        showToast(social
          ? 'Portfolio demo — ' + social + ' link is illustrative for Ambra.'
          : 'Portfolio demo — illustrative link.');
      });
    });
  }

  /* ---------- Footer year ---------- */
  function initYear() {
    var el = $('#year');
    if (el) el.textContent = new Date().getFullYear();
  }

  /* ---------- Boot ---------- */
  function init() {
    initImageFallback();
    initServiceStatus();
    initScrollEffects();
    initNavIndicator();
    initMobileMenu();
    initReveal();
    initStatCounters();
    initDishModal();
    initMenuTabs();
    initReservationForm();
    initContact();
    initPlaceholderLinks();
    initYear();
    initPageLoad();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
