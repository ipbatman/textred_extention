# TextRed 2.2.3 Privacy Policy

Last updated: November 27, 2026.
Developer and copyright holder: ipbatman. Contact: ipbatman69@gmail.com.

## Purpose and website access

TextRed analyzes supported input fields and HTML editors to provide writing, spelling and punctuation suggestions. Access to web pages, including embedded editors, is required for analysis and highlighting. The extension does not request geolocation.

## Local checks

Dictionary and basic punctuation checks run in the browser without transmitting checked text to external services. Online checking is disabled by default.

## LanguageTool

When LanguageTool is enabled in settings, the extension automatically sends the contents of supported multiline fields or HTML editors after a typing pause and when a temporary rate limit clears. Requests use HTTPS POST to https://api.languagetool.org/v2/check. The request contains the text and the language parameter ru-RU. The service also receives ordinary network metadata, including IP addresses. The checked page URL is not included in the request body.

Single-line inputs are excluded from online checking. Editors within elements marked autocomplete="off" or data-textred-private, or containing explicitly protected elements or password inputs, are also excluded. These safeguards cannot identify all confidential information. Do not enable LanguageTool when working with sensitive or confidential text.

The provider's processing and retention practices are governed by the [LanguageTool privacy policy](https://languagetool.org/legal/privacy). The TextRed developer does not control the provider's retention periods.

## Request limits

TextRed limits its own requests to at least five seconds between submissions, up to 20 requests and 75,000 UTF-8 text bytes per rolling minute, and 20,000 text bytes per request. When a temporary limit is reached or an HTTP 429 response occurs, online checks pause and may automatically resume for unchanged text. Text exceeding the maximum request size is not transmitted. Users receive notifications about limits and errors.

Service-wide per-IP limits may also depend on other applications and devices. Compliance with numerical limits alone does not establish permission for automated use of the public API.

## Storage and user controls

The extension stores settings, request timestamps and sizes, temporary blocking deadlines, and the last check status (message, error flag and timestamp) in local browser storage. Text and check results are processed in memory; the extension does not implement persistent storage of checked text or results or transmission to a developer server. The code does not implement advertising analytics or sale of data.

Disable LanguageTool or the extension to stop new online requests. This does not recall requests already sent. Uninstall the extension to remove local settings and counters. Send privacy questions and requests to ipbatman69@gmail.com.

[Русский](PRIVACY.md) · [Separate local edition policy](PRIVACY_LOCAL_EN.md)
