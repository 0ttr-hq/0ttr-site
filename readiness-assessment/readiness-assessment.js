(function () {
  "use strict";

  var DEFAULT_CHECKOUT = {
    stripe: {
      readiness: "",
      diligence: ""
    },
    gumroad: {
      readiness: "",
      diligence: ""
    }
  };

  var existingConfig = window.OTTR_ASSESSMENT_CHECKOUT || {};
  window.OTTR_ASSESSMENT_CHECKOUT = {
    stripe: {
      readiness: (existingConfig.stripe && existingConfig.stripe.readiness) || DEFAULT_CHECKOUT.stripe.readiness,
      diligence: (existingConfig.stripe && existingConfig.stripe.diligence) || DEFAULT_CHECKOUT.stripe.diligence
    },
    gumroad: {
      readiness: (existingConfig.gumroad && existingConfig.gumroad.readiness) || DEFAULT_CHECKOUT.gumroad.readiness,
      diligence: (existingConfig.gumroad && existingConfig.gumroad.diligence) || DEFAULT_CHECKOUT.gumroad.diligence
    }
  };

  var TIERS = {
    readiness: {
      label: "$99 Codebase Readiness Assessment",
      shortPrice: "$99",
      turnaround: "48 business hours from read-only access",
      subjectPrefix: "Codebase Readiness Assessment ($99)"
    },
    diligence: {
      label: "$499 Buyer Diligence Report",
      shortPrice: "$499",
      turnaround: "3 to 5 business days from read-only access",
      subjectPrefix: "Buyer Diligence Report ($499)"
    }
  };

  var STACKS = {
    rails: {
      name: "Rails",
      badge: "Ruby / Rails",
      title: "Ruby on Rails diagnostic scope",
      summary: "Covers Ruby runtime support, Bundler lockfile risk, Rails upgrade blockers, ActiveRecord query behavior, test suite health, and production worker tuning.",
      checks: [
        {
          heading: "Runtime and LTS status",
          detail: "Verify Ruby and Rails security maintenance windows, YJIT eligibility, and native C-extension build constraints."
        },
        {
          heading: "Package and dependency audit",
          detail: "Audit Gemfile.lock for known CVEs, unmaintained gems, git-branch pins, and conflicting transitive constraints."
        },
        {
          heading: "Framework upgrade blockers",
          detail: "Map Zeitwerk autoloading gaps, legacy Webpacker or Sprockets assets, removed APIs, and deprecations blocking the next major Rails release."
        },
        {
          heading: "Database and ORM hazards",
          detail: "Spot ActiveRecord N+1 hotspots, unsafe zero-downtime migrations, missing foreign-key indexes, and connection pool exhaustion risks."
        },
        {
          heading: "Test and CI reliability",
          detail: "Review RSpec or Minitest runtime, quarantined or flaky specs, factory overhead, and CI caching and parallelization gaps."
        },
        {
          heading: "Deployment and operability risks",
          detail: "Inspect Puma and Sidekiq concurrency settings, credentials handling, health checks, and container or Procfile hygiene."
        }
      ]
    },
    "python-django": {
      name: "Python / Django",
      badge: "Python / Django",
      title: "Python and Django diagnostic scope",
      summary: "Covers Python and Django LTS alignment, dependency lockfile hygiene, middleware and ORM hazards, pytest reliability, and WSGI/ASGI deployment risk.",
      checks: [
        {
          heading: "Runtime and LTS status",
          detail: "Check Python interpreter EOL timelines, Django LTS alignment, and compiled wheel or system-library dependencies."
        },
        {
          heading: "Package and dependency audit",
          detail: "Audit requirements.txt, Poetry, or uv lockfiles for CVEs, unpinned transitive packages, and abandoned libraries."
        },
        {
          heading: "Framework upgrade blockers",
          detail: "Identify deprecated Django settings, URL patterns, custom middleware hooks, and sync-to-async compatibility gaps."
        },
        {
          heading: "Database and ORM hazards",
          detail: "Flag unbatched data migrations, select_related or prefetch_related misses, transaction lock contention, and raw SQL surfaces."
        },
        {
          heading: "Test and CI reliability",
          detail: "Evaluate pytest or unittest fixture isolation, database reset overhead, lint and typecheck gating, and flaky integration suites."
        },
        {
          heading: "Deployment and operability risks",
          detail: "Review Gunicorn or Uvicorn worker limits, Celery broker retry settings, static and media serving, and secret configuration."
        }
      ]
    },
    node: {
      name: "Node",
      badge: "Node.js / TS",
      title: "Node.js and TypeScript diagnostic scope",
      summary: "Covers Node Active LTS readiness, lockfile supply-chain exposure, framework major-version blockers, ORM connection pooling, test stability, and container footprint.",
      checks: [
        {
          heading: "Runtime and LTS status",
          detail: "Verify Node.js Active LTS compliance, TypeScript compiler strictness, and CommonJS to ESM boundary friction."
        },
        {
          heading: "Package and dependency audit",
          detail: "Audit package-lock.json, pnpm-lock.yaml, or yarn.lock for high-severity CVEs, postinstall scripts, and duplicated dependency trees."
        },
        {
          heading: "Framework upgrade blockers",
          detail: "Map Next.js, Express, NestJS, or Fastify breaking changes, peer dependency conflicts, and deprecated bundler configs."
        },
        {
          heading: "Database and ORM hazards",
          detail: "Check Prisma, Drizzle, TypeORM, or Knex migration drift, serverless connection exhaustion, and unindexed query paths."
        },
        {
          heading: "Test and CI reliability",
          detail: "Inspect Jest, Vitest, or Playwright flake causes, typecheck and build durations, and monorepo cache invalidation."
        },
        {
          heading: "Deployment and operability risks",
          detail: "Assess memory leaks, unhandled promise rejections, bundle size inflation, graceful shutdown hooks, and container image bloat."
        }
      ]
    },
    php: {
      name: "PHP",
      badge: "PHP / Laravel",
      title: "PHP diagnostic scope",
      summary: "Covers PHP 8.x runtime gaps, Composer lockfile CVEs, Laravel or Symfony upgrade blockers, Eloquent/Doctrine query risks, static analysis readiness, and PHP-FPM tuning.",
      checks: [
        {
          heading: "Runtime and LTS status",
          detail: "Check PHP 8.x security support windows, legacy PHP 7.x deprecations, and required runtime extensions."
        },
        {
          heading: "Package and dependency audit",
          detail: "Audit composer.lock for known advisories, abandoned packages, and restrictive version constraints blocking upgrades."
        },
        {
          heading: "Framework upgrade blockers",
          detail: "Map Laravel, Symfony, or custom legacy framework coupling, deprecated facades, and service-container incompatibilities."
        },
        {
          heading: "Database and ORM hazards",
          detail: "Identify Eloquent or Doctrine N+1 queries, unescaped raw SQL fragments, missing indexes, and destructive schema changes."
        },
        {
          heading: "Test and CI reliability",
          detail: "Evaluate PHPUnit or Pest coverage, PHPStan or Psalm baseline readiness, and deterministic CI database seeding."
        },
        {
          heading: "Deployment and operability risks",
          detail: "Inspect PHP-FPM pool sizing, OPcache settings, queue worker restarts, session storage, and zero-downtime deploy scripts."
        }
      ]
    },
    java: {
      name: "Java",
      badge: "Java / JVM",
      title: "Java and Spring Boot diagnostic scope",
      summary: "Covers JDK LTS readiness, Maven/Gradle dependency drift, Spring Boot 2-to-3 migration blockers, Hibernate pitfalls, Testcontainers reliability, and JVM container sizing.",
      checks: [
        {
          heading: "Runtime and LTS status",
          detail: "Confirm JDK LTS version (17, 21, or 25), bytecode target levels, and build-tool plugin compatibility."
        },
        {
          heading: "Package and dependency audit",
          detail: "Review Maven or Gradle dependency trees for CVE exposure, BOM drift, shaded jar conflicts, and outdated transitive libraries."
        },
        {
          heading: "Framework upgrade blockers",
          detail: "Locate javax to jakarta namespace blockers, Spring Security configuration changes, and Hibernate 6 query incompatibilities."
        },
        {
          heading: "Database and ORM hazards",
          detail: "Spot JPA lazy-loading traps, wide transactional boundaries, connection pool leaks, and Flyway or Liquibase drift."
        },
        {
          heading: "Test and CI reliability",
          detail: "Check JUnit 5 and Testcontainers determinism, build cache hit rates, and slow Spring context reloads in CI."
        },
        {
          heading: "Deployment and operability risks",
          detail: "Inspect JVM heap and GC limits inside containers, startup latency, Actuator endpoint exposure, and secret injection."
        }
      ]
    },
    go: {
      name: "Go",
      badge: "Go",
      title: "Go diagnostic scope",
      summary: "Covers Go toolchain directives, module vulnerability surfaces, API and router drift, SQL pool hygiene, race-detector readiness, and reproducible static builds.",
      checks: [
        {
          heading: "Runtime and LTS status",
          detail: "Verify Go version support, go.mod toolchain directives, deprecated stdlib usage, and unnecessary CGO dependencies."
        },
        {
          heading: "Package and dependency audit",
          detail: "Check go.mod and go.sum against known vulnerability surfaces, indirect module sprawl, and unmaintained third-party packages."
        },
        {
          heading: "Framework upgrade blockers",
          detail: "Identify router, gRPC, or logging library drift, breaking internal package contracts, and code-generation mismatches."
        },
        {
          heading: "Database and ORM hazards",
          detail: "Review database/sql, pgx, sqlc, or GORM context propagation, missing query timeouts, unclosed rows, and pool sizing."
        },
        {
          heading: "Test and CI reliability",
          detail: "Assess go test -race readiness, table-driven coverage on critical paths, and timing-sensitive flaky concurrency tests."
        },
        {
          heading: "Deployment and operability risks",
          detail: "Check goroutine leak vectors, context cancellation, graceful HTTP/gRPC shutdown, and reproducible static binary builds."
        }
      ]
    }
  };

  function isHttpUrl(value) {
    if (typeof value !== "string") return false;
    var trimmed = value.trim();
    return /^https?:\/\/\S+$/i.test(trimmed);
  }

  function resolveCheckout(formEl, tierKey) {
    var hook = window.OTTR_ASSESSMENT_CHECKOUT || {};
    var stripeAttr = tierKey === "diligence" ? formEl.dataset.stripeDiligence : formEl.dataset.stripeReadiness;
    var gumroadAttr = tierKey === "diligence" ? formEl.dataset.gumroadDiligence : formEl.dataset.gumroadReadiness;

    var stripeUrl = (hook.stripe && hook.stripe[tierKey]) || stripeAttr || "";
    if (isHttpUrl(stripeUrl)) {
      return {
        mode: "stripe",
        providerLabel: "Stripe checkout",
        url: stripeUrl.trim()
      };
    }

    var gumroadUrl = (hook.gumroad && hook.gumroad[tierKey]) || gumroadAttr || "";
    if (isHttpUrl(gumroadUrl)) {
      return {
        mode: "gumroad",
        providerLabel: "Gumroad checkout",
        url: gumroadUrl.trim()
      };
    }

    return {
      mode: "mailto",
      providerLabel: "Email intake",
      url: ""
    };
  }

  function init() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.stack-tab[role="tab"]'));
    var scopePanel = document.getElementById("stack-scope-panel");
    var scopeTitle = document.getElementById("scope-title");
    var scopeSummary = document.getElementById("scope-summary");
    var scopeBadge = document.getElementById("scope-badge");
    var scopeChecks = document.getElementById("scope-checks");
    var scopeIntakeLink = document.getElementById("scope-intake-link");

    var formEl = document.getElementById("intake-form");
    var tierSelect = document.getElementById("intake-tier");
    var ecosystemSelect = document.getElementById("intake-ecosystem");
    var hostSelect = document.getElementById("intake-host");
    var sizeSelect = document.getElementById("intake-size");
    var goalSelect = document.getElementById("intake-goal");
    var notesInput = document.getElementById("intake-notes");

    var primaryCta = document.getElementById("intake-primary-cta");
    var mailtoFallback = document.getElementById("intake-mailto-fallback");
    var copyBtn = document.getElementById("copy-intake-brief");
    var statusEl = document.getElementById("intake-status");
    var previewEl = document.getElementById("intake-preview");
    var previewModeTag = document.getElementById("preview-mode-tag");

    if (!formEl || !tierSelect || !ecosystemSelect) {
      return;
    }

    function renderStack(stackKey, options) {
      var data = STACKS[stackKey] || STACKS.rails;
      var syncForm = !options || options.syncForm !== false;

      tabs.forEach(function (tab) {
        var isActive = tab.dataset.stack === stackKey;
        tab.setAttribute("aria-selected", isActive ? "true" : "false");
        tab.tabIndex = isActive ? 0 : -1;
        if (isActive && scopePanel) {
          scopePanel.setAttribute("aria-labelledby", tab.id);
        }
      });

      if (scopeTitle) scopeTitle.textContent = data.title;
      if (scopeSummary) scopeSummary.textContent = data.summary;
      if (scopeBadge) scopeBadge.textContent = data.badge;
      if (scopeIntakeLink) scopeIntakeLink.textContent = "Use " + data.name + " in intake";

      if (scopeChecks) {
        scopeChecks.innerHTML = "";
        data.checks.forEach(function (item) {
          var li = document.createElement("li");
          li.className = "scope-check";

          var heading = document.createElement("h4");
          heading.textContent = item.heading;

          var detail = document.createElement("p");
          detail.textContent = item.detail;

          li.appendChild(heading);
          li.appendChild(detail);
          scopeChecks.appendChild(li);
        });
      }

      if (syncForm && ecosystemSelect.value !== stackKey) {
        ecosystemSelect.value = stackKey;
      }

      updateIntake();
    }

    function buildBrief() {
      var tierKey = TIERS[tierSelect.value] ? tierSelect.value : "readiness";
      var tier = TIERS[tierKey];
      var stack = STACKS[ecosystemSelect.value] || STACKS.rails;
      var host = hostSelect ? hostSelect.value : "GitHub";
      var size = sizeSelect ? sizeSelect.value : "50k to 250k LOC";
      var goal = goalSelect ? goalSelect.value : "Upgrade readiness";
      var notes = notesInput && notesInput.value.trim() ? notesInput.value.trim() : "None provided";

      var lines = [
        "Package: " + tier.label,
        "Turnaround: " + tier.turnaround,
        "Primary ecosystem: " + stack.name,
        "Repository access: " + host,
        "Approximate size: " + size,
        "Primary goal: " + goal,
        "Notes / deadline: " + notes
      ];

      var subject = tier.subjectPrefix + " - " + stack.name;
      var body = lines.join("\n");
      var mailtoHref =
        "mailto:hello@0ttr.com?subject=" +
        encodeURIComponent(subject) +
        "&body=" +
        encodeURIComponent(body);

      return {
        tierKey: tierKey,
        tier: tier,
        stack: stack,
        text: body,
        mailtoHref: mailtoHref
      };
    }

    function updateIntake() {
      var brief = buildBrief();
      var checkout = resolveCheckout(formEl, brief.tierKey);

      if (previewEl) {
        previewEl.textContent = brief.text;
      }

      if (previewModeTag) {
        previewModeTag.textContent = checkout.providerLabel;
      }

      if (mailtoFallback) {
        mailtoFallback.setAttribute("href", brief.mailtoHref);
      }

      if (primaryCta) {
        if (checkout.mode === "stripe") {
          primaryCta.setAttribute("href", checkout.url);
          primaryCta.setAttribute("target", "_blank");
          primaryCta.setAttribute("rel", "noopener noreferrer");
          primaryCta.textContent = "Proceed to Stripe checkout (" + brief.tier.shortPrice + ")";
        } else if (checkout.mode === "gumroad") {
          primaryCta.setAttribute("href", checkout.url);
          primaryCta.setAttribute("target", "_blank");
          primaryCta.setAttribute("rel", "noopener noreferrer");
          primaryCta.textContent = "Proceed to Gumroad checkout (" + brief.tier.shortPrice + ")";
        } else {
          primaryCta.setAttribute("href", brief.mailtoHref);
          primaryCta.removeAttribute("target");
          primaryCta.removeAttribute("rel");
          primaryCta.textContent =
            brief.tierKey === "diligence"
              ? "Start $499 diligence via email"
              : "Start $99 assessment via email";
        }
      }
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        renderStack(tab.dataset.stack, { syncForm: true });
      });

      tab.addEventListener("keydown", function (event) {
        var nextIndex = null;
        if (event.key === "ArrowRight") {
          nextIndex = (index + 1) % tabs.length;
        } else if (event.key === "ArrowLeft") {
          nextIndex = (index - 1 + tabs.length) % tabs.length;
        } else if (event.key === "Home") {
          nextIndex = 0;
        } else if (event.key === "End") {
          nextIndex = tabs.length - 1;
        }

        if (nextIndex !== null) {
          event.preventDefault();
          var targetTab = tabs[nextIndex];
          targetTab.focus();
          renderStack(targetTab.dataset.stack, { syncForm: true });
        }
      });
    });

    ecosystemSelect.addEventListener("change", function () {
      renderStack(ecosystemSelect.value, { syncForm: false });
    });

    [tierSelect, hostSelect, sizeSelect, goalSelect, notesInput].forEach(function (control) {
      if (!control) return;
      var eventName = control.tagName === "TEXTAREA" ? "input" : "change";
      control.addEventListener(eventName, function () {
        updateIntake();
        if (statusEl && statusEl.textContent) {
          statusEl.textContent = "";
        }
      });
    });

    var tierButtons = Array.prototype.slice.call(document.querySelectorAll("[data-select-tier]"));
    tierButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        var selected = button.getAttribute("data-select-tier");
        if (selected && TIERS[selected]) {
          tierSelect.value = selected;
          if (selected === "diligence" && goalSelect) {
            goalSelect.value = "Pre-acquisition diligence";
          }
          updateIntake();
          var intakeSection = document.getElementById("intake");
          if (intakeSection) {
            var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            intakeSection.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
          }
          tierSelect.focus({ preventScroll: true });
          if (statusEl) {
            statusEl.textContent = "Selected " + TIERS[selected].label + ".";
          }
        }
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var brief = buildBrief();

        function reportSuccess() {
          if (statusEl) {
            statusEl.textContent = "Intake brief copied to clipboard. Paste it into an email to hello@0ttr.com.";
          }
        }

        function fallbackCopy(text) {
          var helper = document.createElement("textarea");
          helper.value = text;
          helper.setAttribute("readonly", "");
          helper.style.position = "fixed";
          helper.style.opacity = "0";
          document.body.appendChild(helper);
          helper.select();
          var copied = false;
          try {
            copied = document.execCommand("copy");
          } catch (err) {
            copied = false;
          }
          document.body.removeChild(helper);
          if (copied) {
            reportSuccess();
          } else if (statusEl) {
            statusEl.textContent = "Clipboard unavailable. Copy the brief from the preview panel or use Send structured intake email.";
          }
        }

        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          navigator.clipboard.writeText(brief.text).then(reportSuccess, function () {
            fallbackCopy(brief.text);
          });
        } else {
          fallbackCopy(brief.text);
        }
      });
    }

    renderStack(ecosystemSelect.value || "rails", { syncForm: false });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
