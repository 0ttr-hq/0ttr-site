(function () {
  "use strict";

  var RECIPIENT = "hello@0ttr.com";

  function isValidEndpoint(value) {
    if (typeof value !== "string") return false;
    var trimmed = value.trim();
    if (!trimmed) return false;
    return /^https?:\/\/\S+$/i.test(trimmed) || trimmed.indexOf("/") === 0;
  }

  function resolveEndpoint(formEl) {
    var globalEndpoint =
      typeof window.OTTR_VOICE_WAITLIST_ENDPOINT === "string"
        ? window.OTTR_VOICE_WAITLIST_ENDPOINT
        : "";
    var attrEndpoint = formEl && formEl.dataset ? formEl.dataset.waitlistEndpoint || "" : "";
    var candidate = globalEndpoint || attrEndpoint;
    return isValidEndpoint(candidate) ? candidate.trim() : "";
  }

  function initDemoControls() {
    var video = document.getElementById("voice-demo-video");
    var toggleBtn = document.getElementById("demo-toggle-btn");
    if (!video || !toggleBtn) return;

    var reduceMotion =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      video.pause();
      toggleBtn.textContent = "Play demo";
      toggleBtn.setAttribute("aria-pressed", "true");
    }

    function syncLabel() {
      if (video.paused) {
        toggleBtn.textContent = "Play demo";
        toggleBtn.setAttribute("aria-pressed", "true");
      } else {
        toggleBtn.textContent = "Pause demo";
        toggleBtn.setAttribute("aria-pressed", "false");
      }
    }

    toggleBtn.addEventListener("click", function () {
      if (video.paused) {
        var playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(function () {});
        }
      } else {
        video.pause();
      }
      syncLabel();
    });

    video.addEventListener("play", syncLabel);
    video.addEventListener("pause", syncLabel);
  }

  function initWaitlist() {
    var formEl = document.getElementById("waitlist-form");
    var emailInput = document.getElementById("waitlist-email");
    var macSelect = document.getElementById("waitlist-mac");
    var licenseSelect = document.getElementById("waitlist-license");
    var workflowSelect = document.getElementById("waitlist-workflow");
    var honeypotInput = document.getElementById("waitlist-website");

    var submitBtn = document.getElementById("waitlist-submit-btn");
    var mailtoLink = document.getElementById("waitlist-mailto-link");
    var copyBtn = document.getElementById("waitlist-copy-btn");
    var previewEl = document.getElementById("waitlist-preview");
    var modeTag = document.getElementById("waitlist-mode-tag");
    var statusEl = document.getElementById("waitlist-status");

    if (!formEl || !macSelect || !licenseSelect || !workflowSelect) {
      return;
    }

    var endpoint = resolveEndpoint(formEl);

    function buildPayload() {
      var email = emailInput && emailInput.value ? emailInput.value.trim() : "";
      var mac = macSelect.value;
      var license = licenseSelect.value;
      var workflow = workflowSelect.value;

      var lines = [
        "Product: 0ttrVoice (macOS Apple Silicon)",
        "Reply email: " + (email || "Send from this address"),
        "Mac hardware: " + mac,
        "License interest: " + license,
        "Primary workflow: " + workflow,
        "Request: Notify me when the notarized macOS release opens."
      ];

      var subject = "0ttrVoice Release Waitlist - " + license;
      var body = lines.join("\n");
      var href =
        "mailto:" +
        RECIPIENT +
        "?subject=" +
        encodeURIComponent(subject) +
        "&body=" +
        encodeURIComponent(body);

      return {
        email: email,
        mac: mac,
        license: license,
        workflow: workflow,
        subject: subject,
        body: body,
        mailtoHref: href
      };
    }

    function updatePreview() {
      var payload = buildPayload();
      if (previewEl) {
        previewEl.textContent = payload.body;
      }
      if (mailtoLink) {
        mailtoLink.setAttribute("href", payload.mailtoHref);
      }
      if (modeTag) {
        modeTag.textContent = endpoint ? "Cloudflare capture" : "Direct email";
      }
      if (submitBtn) {
        submitBtn.textContent = endpoint
          ? "Notify me on release"
          : "Open pre-filled waitlist email";
      }
    }

    function setStatus(message) {
      if (statusEl) {
        statusEl.textContent = message;
      }
    }

    formEl.addEventListener("submit", function (event) {
      event.preventDefault();
      var payload = buildPayload();

      if (honeypotInput && honeypotInput.value.trim()) {
        setStatus("Release notification request recorded.");
        return;
      }

      if (!endpoint) {
        window.location.href = payload.mailtoHref;
        setStatus("Opened your email client with a pre-filled waitlist message to hello@0ttr.com.");
        return;
      }

      if (!payload.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
        setStatus("Enter a valid email address or use the direct email link.");
        if (emailInput) emailInput.focus();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
      }
      setStatus("Submitting release notification request...");

      fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          product: "0ttrVoice",
          email: payload.email,
          mac: payload.mac,
          license: payload.license,
          workflow: payload.workflow
        })
      })
        .then(function (response) {
          if (!response.ok) {
            throw new Error("HTTP " + response.status);
          }
          setStatus("You are on the 0ttrVoice release list. We will email once when the notarized DMG ships.");
          formEl.reset();
          updatePreview();
        })
        .catch(function () {
          setStatus("Capture endpoint unavailable. Use the pre-filled email button or copy the request below.");
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
          }
        });
    });

    [emailInput, macSelect, licenseSelect, workflowSelect].forEach(function (control) {
      if (!control) return;
      var eventName = control.tagName === "INPUT" ? "input" : "change";
      control.addEventListener(eventName, function () {
        updatePreview();
        if (statusEl && statusEl.textContent) {
          setStatus("");
        }
      });
    });

    var tierButtons = Array.prototype.slice.call(document.querySelectorAll("[data-select-license]"));
    tierButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        var value = button.getAttribute("data-select-license");
        if (value) {
          licenseSelect.value = value;
          updatePreview();
          var waitlistSection = document.getElementById("waitlist");
          if (waitlistSection) {
            var reduceMotion =
              window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            waitlistSection.scrollIntoView({
              behavior: reduceMotion ? "auto" : "smooth",
              block: "start"
            });
          }
          if (emailInput) {
            emailInput.focus({ preventScroll: true });
          }
          setStatus("Selected " + value + " for release notification.");
        }
      });
    });

    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var payload = buildPayload();

        function reportCopied() {
          setStatus("Waitlist request copied. Paste it into an email to hello@0ttr.com.");
        }

        function fallbackCopy(text) {
          var helper = document.createElement("textarea");
          helper.value = text;
          helper.setAttribute("readonly", "");
          helper.style.position = "fixed";
          helper.style.opacity = "0";
          document.body.appendChild(helper);
          helper.select();
          var ok = false;
          try {
            ok = document.execCommand("copy");
          } catch (err) {
            ok = false;
          }
          document.body.removeChild(helper);
          if (ok) {
            reportCopied();
          } else {
            setStatus("Clipboard unavailable. Copy the text from the preview panel or use Open pre-filled email.");
          }
        }

        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          navigator.clipboard.writeText(payload.body).then(reportCopied, function () {
            fallbackCopy(payload.body);
          });
        } else {
          fallbackCopy(payload.body);
        }
      });
    }

    updatePreview();
  }

  function init() {
    initDemoControls();
    initWaitlist();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
