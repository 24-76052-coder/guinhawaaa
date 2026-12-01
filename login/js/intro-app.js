/* ==========================================================================
   GUINHAWA — React cinematic egg-hatching intro
   Uses the vendored React 18 + Framer Motion UMD builds. No build step.
   ========================================================================== */

(function () {
  'use strict';

  var React = window.React;
  var ReactDOM = window.ReactDOM;
  var MotionLib = window.Motion;
  var rootEl = document.getElementById('introReactRoot');
  var appBase = new URL('../../', document.currentScript.src).pathname.replace(/\/$/, '');
  var LOGO_SRC = appBase + '/assets/images/guinhawa-logo.png';

  if (!React || !ReactDOM || !MotionLib || !rootEl) {
    // If the vendored libs fail, reveal the site instead of blocking it.
    document.body.classList.remove('intro-active');
    document.body.classList.add('intro-revealed');
    document.documentElement.classList.remove('intro-lock');
    var intro = document.getElementById('intro');
    if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
    var fallbackMark = document.querySelector('.brand__mark');
    if (fallbackMark && !fallbackMark.querySelector('.brand__logo')) {
      var fallbackImg = document.createElement('img');
      fallbackImg.className = 'brand__logo';
      fallbackImg.src = LOGO_SRC;
      fallbackImg.alt = 'Guinhawa Poultry Supply logo';
      fallbackImg.width = 512;
      fallbackImg.height = 512;
      fallbackMark.appendChild(fallbackImg);
    }
    return;
  }

  var h = React.createElement;
  var useState = React.useState;
  var useEffect = React.useEffect;
  var useMemo = React.useMemo;
  var useRef = React.useRef;
  var useCallback = React.useCallback;
  var motion = MotionLib.motion;

  var TOTAL_MS = 7800;
  var FADE_MS = 850;
  var SKIP_MS = 620;
  var REDUCED_HOLD_MS = 1600;
  var FEATHER_SRC = appBase + '/assets/images/feather-hd.png';

  var SHARDS = [
    { dx: -72, dy: -34, rot: -130, size: 10, delay: 0 },
    { dx: 66, dy: -42, rot: 150, size: 8, delay: 0.04 },
    { dx: -48, dy: 20, rot: -90, size: 7, delay: 0.02 },
    { dx: 54, dy: 26, rot: 110, size: 9, delay: 0.06 },
    { dx: -88, dy: 12, rot: -170, size: 6, delay: 0.03 },
    { dx: 92, dy: 8, rot: 180, size: 7, delay: 0.05 },
    { dx: -30, dy: -62, rot: -70, size: 8, delay: 0.01 },
    { dx: 36, dy: -70, rot: 100, size: 6, delay: 0.07 },
    { dx: -66, dy: 48, rot: -150, size: 7, delay: 0.08 },
    { dx: 74, dy: 52, rot: 140, size: 5, delay: 0.09 }
  ];

  function seeded(seed) {
    var value = seed >>> 0;
    return function () {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function makeParticles() {
    var random = seeded(20261130);
    var groups = [
      { type: 'emerald', count: 14, min: 1.4, max: 4.2, maxDelay: 3.2, minDur: 6, maxDur: 11, drift: 140, minOpacity: 0.6 },
      { type: 'gold', count: 7, min: 1.8, max: 5, maxDelay: 2.8, minDur: 7, maxDur: 12, drift: 170, minOpacity: 0.55 },
      { type: 'leaf', count: 5, min: 4, max: 9, maxDelay: 2.4, minDur: 8, maxDur: 13, drift: 190, minOpacity: 0.4 },
      { type: 'spark', count: 5, min: 1.5, max: 2.4, maxDelay: 5, minDur: 4, maxDur: 8, drift: 0, minOpacity: 0.85 }
    ];
    var out = [];
    groups.forEach(function (group, groupIndex) {
      for (var i = 0; i < group.count; i += 1) {
        out.push(
          h('span', {
            key: group.type + '-' + i,
            className: 'intro__particle intro__particle--' + group.type,
            style: {
              '--x': (random() * 100).toFixed(2) + '%',
              '--y': (10 + random() * 80).toFixed(2) + '%',
              '--s': (group.min + random() * (group.max - group.min)).toFixed(2) + 'px',
              '--delay': (random() * group.maxDelay).toFixed(2) + 's',
              '--d': (group.minDur + random() * (group.maxDur - group.minDur)).toFixed(2) + 's',
              '--drift': Math.round((random() - 0.5) * group.drift) + 'px',
              '--spin': Math.round(90 + random() * 220) + 'deg',
              '--p-o': (group.minOpacity + random() * 0.2).toFixed(2)
            }
          })
        );
      }
    });
    return out;
  }

  function ClipDefs() {
    return h(
      'svg',
      { className: 'egg-react__defs', 'aria-hidden': 'true', focusable: 'false' },
      h(
        'defs',
        null,
        h(
          'clipPath',
          { id: 'egg-react-full-clip', clipPathUnits: 'objectBoundingBox' },
          h('path', {
            d: 'M0.01 0.01 H0.99 V0.99 H0.01 Z'
          })
        ),
        h(
          'clipPath',
          { id: 'egg-react-egg-clip', clipPathUnits: 'objectBoundingBox' },
          h('path', {
            d: 'M0.5 0.01 C0.29 0.01 0.14 0.13 0.09 0.32 C0.04 0.5 0.06 0.72 0.18 0.88 C0.27 0.97 0.39 0.995 0.5 0.995 C0.61 0.995 0.73 0.97 0.82 0.88 C0.94 0.72 0.96 0.5 0.91 0.32 C0.86 0.13 0.71 0.01 0.5 0.01 Z'
          })
        ),
        h(
          'clipPath',
          { id: 'egg-react-top-clip', clipPathUnits: 'objectBoundingBox' },
          h('path', {
            d: 'M0 0 H1 V0.52 L0.94 0.54 L0.88 0.51 L0.82 0.54 L0.76 0.51 L0.70 0.545 L0.64 0.515 L0.58 0.54 L0.52 0.51 L0.46 0.545 L0.40 0.515 L0.34 0.54 L0.28 0.51 L0.22 0.545 L0.16 0.515 L0.10 0.54 L0.04 0.51 L0 0.53 Z'
          })
        ),
        h(
          'clipPath',
          { id: 'egg-react-bottom-clip', clipPathUnits: 'objectBoundingBox' },
          h('path', {
            d: 'M0 0.53 L0.04 0.51 L0.10 0.54 L0.16 0.515 L0.22 0.545 L0.28 0.51 L0.34 0.54 L0.40 0.515 L0.46 0.545 L0.52 0.51 L0.58 0.54 L0.64 0.515 L0.70 0.545 L0.76 0.51 L0.82 0.54 L0.88 0.51 L0.94 0.54 L1 0.52 V1 H0 Z'
          })
        )
      )
    );
  }

  function Egg({ reduced, flight, onLanded }) {
    var coverAnim = reduced
      ? { opacity: 0 }
      : { opacity: 0, transition: { duration: 0.2, delay: 4.04, ease: 'linear' } };
    var shellTopAnim = reduced
      ? { x: 150, y: -270, rotate: 38, opacity: 0 }
      : {
          x: [0, 1, 24, 72, 104, 126, 150],
          y: [0, -5, -58, -140, -196, -232, -272],
          rotate: [0, -0.7, 9, 20, 28, 34, 40],
          opacity: [1, 1, 1, 0.92, 0.45, 0, 0],
          transition: { duration: 1.25, delay: 4.15, ease: [0.22, 0.68, 0.24, 1] }
        };
    var shellBottomAnim = reduced
      ? { x: -48, y: 84, rotate: -12, opacity: 0 }
      : {
          x: [0, -2, -16, -34, -48],
          y: [0, 5, 27, 58, 84],
          rotate: [0, -0.8, -4.5, -9, -12],
          opacity: [1, 1, 0.9, 0.35, 0],
          transition: { duration: 1.2, delay: 4.15, ease: [0.22, 0.68, 0.24, 1] }
        };
    var cavityAnim = reduced
      ? { opacity: 0 }
      : {
          opacity: [0, 0.18, 0.55, 0.2, 0],
          transition: { duration: 2.35, delay: 2.05, ease: 'easeInOut', times: [0, 0.32, 0.58, 0.78, 1] }
        };
    var logoAnim;
    if (flight) {
      logoAnim = {
        opacity: 1,
        x: flight.x,
        y: flight.y,
        scale: flight.scale,
        filter: 'blur(0px) brightness(1)',
        transition: { duration: 1.7, ease: [0.22, 0.7, 0.2, 1] }
      };
    } else if (reduced) {
      logoAnim = { opacity: 1, y: -24, scale: 1, filter: 'blur(0px) brightness(1)' };
    } else {
      logoAnim = {
        opacity: [0, 1, 1],
        y: [42, -10, -24],
        scale: [0.32, 0.94, 1],
        filter: ['blur(12px) brightness(1.6)', 'blur(0px) brightness(1.04)', 'blur(0px) brightness(1)'],
        transition: {
          duration: 1.4,
          delay: 5.1,
          ease: [0.16, 0.84, 0.3, 1],
          times: [0, 0.68, 1]
        }
      };
    }

    return h(
      'div',
      { className: 'egg-react', style: { position: 'absolute', inset: 0 } },
      h(ClipDefs),
      h('div', { className: 'egg-react__halo' }),
      h('div', { className: 'egg-react__rays' }),
      h('div', { className: 'egg-react__shadow' }),

      h(
        motion.div,
        {
          className: 'egg-react__float',
          initial: reduced ? false : { opacity: 0, y: 46, scale: 0.9, filter: 'blur(9px)' },
          animate: reduced
            ? { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
            : { opacity: 1, y: [0, -7, 0], scale: 1, filter: 'blur(0px)' },
          transition: reduced
            ? { duration: 0 }
            : {
                opacity: { duration: 1.55, delay: 0.3, ease: [0.2, 0.78, 0.26, 1] },
                y: { duration: 5.4, delay: 1.85, repeat: Infinity, ease: 'easeInOut' },
                scale: { duration: 1.55, delay: 0.3, ease: [0.2, 0.78, 0.26, 1] },
                filter: { duration: 1.55, delay: 0.3 }
              }
        },
        h(
          motion.div,
          {
            className: 'egg-react__shake',
            animate: reduced
              ? { x: 0, rotate: 0 }
              : {
                  x: [0, -1.4, 1.7, -1.9, 2.1, -2.3, 2.5, -2.7, 2.9, -3, 3.1, -3.2, 3.2, -2.6, 0],
                  rotate: [0, -1.1, 1.2, -1.4, 1.5, -1.6, 1.7, -1.8, 1.9, -2, 2.1, -2.1, 2.1, -1.7, 0]
                },
            transition: reduced
              ? { duration: 0 }
              : { duration: 2.35, delay: 1.95, ease: [0.36, 0.07, 0.19, 0.97] }
          },
          h(
            'div',
            { className: 'egg-react__stage' },
            h(
              'div',
              { className: 'egg-react__logo' },
              h(motion.div, {
                className: 'egg-react__logo-glow',
                initial: reduced ? false : { opacity: 0, scale: 0.45 },
                animate: flight
                  ? { opacity: 0, scale: 1.35, transition: { duration: 0.55 } }
                  : reduced
                    ? { opacity: 0.75, scale: 1 }
                    : {
                        opacity: [0, 0.9, 0.75],
                        scale: [0.45, 0.86, 1],
                        transition: { duration: 1.6, delay: 5.05, ease: 'easeOut', times: [0, 0.45, 1] }
                      }
              }),
              h(motion.img, {
                src: LOGO_SRC,
                alt: 'Guinhawa Poultry Supply',
                width: 512,
                height: 512,
                initial: reduced ? false : { opacity: 0, y: 42, scale: 0.32, filter: 'blur(12px) brightness(1.6)' },
                animate: logoAnim,
                // Hand off exactly when the flight finishes, not on a fixed timer.
                onAnimationComplete: function () {
                  if (flight && onLanded) onLanded();
                }
              })
            ),

            h(
              'div',
              { className: 'egg-react__visual' },
              h(
                motion.div,
                {
                  className: 'egg-react__cavity',
                  style: { clipPath: 'url(#egg-react-egg-clip)' },
                  initial: reduced ? false : { opacity: 0 },
                  animate: cavityAnim
                },
                h('div', { className: 'egg-react__cavity-core' })
              ),

              h(
                motion.div,
                {
                  className: 'egg-react__photo egg-react__photo--bottom',
                  style: { clipPath: 'url(#egg-react-bottom-clip)', transformOrigin: '50% 20%' },
                  initial: reduced ? false : { x: 0, y: 0, rotate: 0, opacity: 1 },
                  animate: shellBottomAnim
                },
                h('div', { className: 'egg-react__shade egg-react__shade--bottom' })
              ),

              h(
                motion.div,
                {
                  className: 'egg-react__photo egg-react__photo--top',
                  style: { clipPath: 'url(#egg-react-top-clip)', transformOrigin: '50% 80%' },
                  initial: reduced ? false : { x: 0, y: 0, rotate: 0, opacity: 1 },
                  animate: shellTopAnim
                },
                h('div', { className: 'egg-react__shade egg-react__shade--top' })
              ),

              h(
                motion.div,
                {
                  className: 'egg-react__photo egg-react__photo--cover',
                  initial: reduced ? false : { opacity: 1 },
                  animate: coverAnim
                },
                h('div', { className: 'egg-react__shade' })
              ),

            ),

            h(motion.div, {
              className: 'egg-react__burst',
              initial: reduced ? false : { opacity: 0, scale: 0.2 },
              animate: reduced
                ? { opacity: 0, scale: 1 }
                : {
                    opacity: [0, 0.95, 0.55, 0],
                    scale: [0.2, 0.72, 1.35, 2.15],
                    transition: { duration: 1.55, delay: 4.18, ease: 'easeOut', times: [0, 0.12, 0.42, 1] }
                  }
            }),

            h(
              'div',
              { className: 'egg-react__shards' },
              SHARDS.map(function (shard, index) {
                return h(motion.span, {
                  key: 'shard-' + index,
                  className: 'egg-react__shard',
                  style: {
                    width: shard.size + 'px',
                    height: shard.size * 1.25 + 'px',
                    marginLeft: -shard.size / 2 + 'px',
                    marginTop: -shard.size / 2 + 'px',
                    backgroundPosition: (28 + ((index * 17) % 44)) + '% ' + (18 + ((index * 11) % 56)) + '%'
                  },
                  initial: reduced ? false : { opacity: 0, x: 0, y: 0, rotate: 0, scale: 0.5 },
                  animate: reduced
                    ? { opacity: 0, x: shard.dx, y: shard.dy, rotate: shard.rot, scale: 0.85 }
                    : {
                        opacity: [0, 1, 0.9, 0],
                        x: [0, shard.dx * 0.35, shard.dx],
                        y: [0, shard.dy * 0.35, shard.dy],
                        rotate: [0, shard.rot * 0.5, shard.rot],
                        scale: [0.5, 1, 0.85],
                        transition: {
                          duration: 1.25,
                          delay: 4.18 + shard.delay,
                          ease: [0.17, 0.67, 0.3, 1],
                          times: [0, 0.08, 0.55, 1]
                        }
                      }
                });
              })
            )
          )
        )
      )
    );
  }

  function IntroApp() {
    var reducedQuery = typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
    var initialReduced = !!(reducedQuery && reducedQuery.matches);
    var reducedRef = useRef(initialReduced);

    var leavingRef = useRef(false);
    var doneRef = useRef(false);
    var timersRef = useRef([]);
    var fastRef = useRef(false);

    var leavingState = useState(false);
    var leaving = leavingState[0];
    var setLeaving = leavingState[1];

    var flightState = useState(null);
    var flight = flightState[0];
    var setFlight = flightState[1];

    var particles = useMemo(makeParticles, []);
    var feathers = useMemo(function () {
      return Array.from({ length: 24 }, function (_, index) {
        return h(
          'div',
          { key: 'feather-' + index, className: 'intro__feather' },
          h('img', {
            className: 'intro__feather-img',
            src: FEATHER_SRC,
            alt: '',
            width: 1841,
            height: 1309
          })
        );
      });
    }, []);

    var clearTimers = useCallback(function () {
      timersRef.current.forEach(function (timer) {
        window.clearTimeout(timer);
      });
      timersRef.current = [];
    }, []);

    var removeIntro = useCallback(function () {
      document.body.classList.remove('intro-active', 'intro-play', 'intro-revealed', 'intro-landing');
      document.documentElement.classList.remove('intro-lock');
      ReactDOM.unmountComponentAtNode(rootEl);
      var host = document.getElementById('intro');
      if (host && host.parentNode) host.parentNode.removeChild(host);
    }, []);

    // The flown logo becomes the sign-in page's logo; no static copy exists.
    var logoPlacedRef = useRef(false);
    var placeLoginLogo = useCallback(function () {
      if (logoPlacedRef.current) return;
      logoPlacedRef.current = true;
      var mark = document.querySelector('.brand__mark');
      if (!mark || mark.querySelector('.brand__logo')) return;
      var flown = document.querySelector('.egg-react__logo img');
      var img = flown ? flown.cloneNode(true) : document.createElement('img');
      img.className = 'brand__logo brand__logo--landed';
      img.src = LOGO_SRC;
      img.alt = 'Guinhawa Poultry Supply logo';
      img.width = 512;
      img.height = 512;
      img.removeAttribute('style');
      mark.appendChild(img);
    }, []);

    var finish = useCallback(function (fast) {
      if (doneRef.current) return;
      doneRef.current = true;
      placeLoginLogo();
      fastRef.current = !!fast;
      clearTimers();
      document.body.classList.remove('intro-active');
      document.body.classList.add('intro-revealed');
      setLeaving(true);
      timersRef.current.push(
        window.setTimeout(removeIntro, fast ? SKIP_MS : FADE_MS)
      );
    }, [clearTimers, removeIntro, placeLoginLogo]);

    var landedRef = useRef(false);
    var finishFlight = useCallback(function () {
      if (landedRef.current || doneRef.current) return;
      landedRef.current = true;
      // Reveal the mark; finish() transplants the flown logo into it.
      document.body.classList.remove('intro-landing');
      finish(false);
    }, [finish]);

    // After the logo appears, land it smoothly onto the login card logo.
    var startFlight = useCallback(function () {
      if (doneRef.current) return;
      var logo = document.querySelector('.egg-react__logo img');
      var mark = document.querySelector('.brand__mark');
      if (!logo || !mark) {
        finish(false);
        return;
      }
      var from = logo.getBoundingClientRect();
      var to = mark.getBoundingClientRect();
      var dx = (to.left + to.width / 2) - (from.left + from.width / 2);
      var dy = (to.top + to.height / 2) - (from.top + from.height / 2);
      // Land slightly larger than the real login logo for a bit more presence.
      var scale = Math.max(0.06, Math.min(1.5, (to.width * 1.1) / from.width));

      document.body.classList.add('intro-landing');
      setFlight({ x: dx, y: -24 + dy, scale: scale });
      // Safety net if the animation callback never reports completion.
      // finish() clears it on the normal path.
      timersRef.current.push(window.setTimeout(finishFlight, 2000));
    }, [finish, finishFlight]);

    useEffect(function () {
      document.documentElement.classList.add('intro-lock');
      document.body.classList.add('intro-active', 'intro-play');

      if (initialReduced) {
        timersRef.current.push(window.setTimeout(function () { finish(true); }, REDUCED_HOLD_MS));
      } else {
        timersRef.current.push(window.setTimeout(startFlight, 7400));
      }

      function onKeyDown(event) {
        if (event.key === 'Escape') finish(true);
      }
      document.addEventListener('keydown', onKeyDown);

      return function () {
        clearTimers();
        document.removeEventListener('keydown', onKeyDown);
        document.body.classList.remove('intro-active', 'intro-play', 'intro-landing');
        document.documentElement.classList.remove('intro-lock');
      };
    }, [finish, clearTimers, initialReduced, startFlight]);

    return h(
      motion.div,
      {
        className: 'intro__react-root',
        initial: { opacity: 1 },
        animate: { opacity: leaving ? 0 : 1 },
        transition: { duration: leaving ? (fastRef.current ? SKIP_MS / 1000 : FADE_MS / 1000) : 0, ease: 'easeInOut' },
        style: { pointerEvents: leaving ? 'none' : 'auto' }
      },
      h('div', { className: 'intro__backdrop', 'aria-hidden': 'true' }),

      h(
        'div',
        { className: 'intro__fx', 'aria-hidden': 'true' },
        h(
          'div',
          { className: 'intro__lighting' },
          ['one', 'two', 'three', 'four', 'five'].map(function (name) {
            return h('span', { key: name, className: 'intro__ray intro__ray--' + name });
          })
        ),
        h(
          'div',
          { className: 'intro__atmosphere' },
          h('span', { className: 'intro__orb intro__orb--one' }),
          h('span', { className: 'intro__orb intro__orb--two' })
        ),
        h('div', { className: 'intro__particles' }, particles),
        h('div', { className: 'intro__feathers' }, feathers)
      ),

      h(
        'div',
        { className: 'intro__hatch' },
        h(Egg, { reduced: initialReduced, flight: flight, onLanded: finishFlight })
      ),

      h(
        'button',
        {
          className: 'intro__skip',
          id: 'introSkip',
          type: 'button',
          onClick: function () { finish(true); }
        },
        'Skip intro'
      )
    );
  }

  ReactDOM.render(h(IntroApp), rootEl);
})();
