# Security Policy

## Reporting a vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Instead, report them privately using one of the following:

- [GitHub private vulnerability reporting](https://github.com/velvetrunner/w2m/security/advisories/new) (preferred), or
- email **ivan@ivan.place**.

Reports in Bulgarian or English are welcome.

Please include as much of the following as you can, to help triage quickly:

- The type of issue (e.g. XSS in the web UI, a CSP bypass, prototype pollution, ReDoS).
- The affected component: the converter (`src/`), the site (`web/`), or the Cloudflare Worker (`worker/`).
- Step-by-step instructions to reproduce, and a proof-of-concept if possible.
- The impact, including how an attacker might exploit it.

You can expect an initial response within a few days.

## Scope

w2m ([w2m.ivan.place](https://w2m.ivan.place)) converts `.docx` files to Markdown entirely in your browser. **No document content is ever uploaded.** Security reports that assume server-side processing of document content do not apply.

The converter follows the open-source [word-to-markdown-js](https://github.com/benbalter/word-to-markdown-js). If an issue is in the converter itself, it likely affects upstream too; I'll pass it on unless you'd rather report it there yourself.
