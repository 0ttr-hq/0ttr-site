.PHONY: check lint test lighthouse

SHELL := /usr/bin/env bash

check: lint test

lint:
	python3 .github/scripts/validate.py

lighthouse:
	node .github/scripts/lighthouse_check.mjs

test:
	@set -euo pipefail; \
	if command -v lighthouse >/dev/null 2>&1 || [ -n "$${CI:-}" ]; then \
		node .github/scripts/lighthouse_check.mjs; \
	else \
		echo "warning: lighthouse CLI not installed; skipping lighthouse audit locally (install with: npm i -g lighthouse@12)" >&2; \
	fi
