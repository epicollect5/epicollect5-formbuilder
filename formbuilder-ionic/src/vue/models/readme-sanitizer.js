'use strict';

import DOMPurify from 'dompurify';
import {PARAMETERS} from '@/config/parameters.js';
import {decodeReadme, encodeReadme} from '@/models/question-text.js';

/*
    The readme render policy, identical to the mobile app's htmlDecode
    (DOMPurify, src/services/utilities/utils-service.js): tags outside the
    legacy allowlist are stripped — anchors unwrap to their label text (no
    clickable links), images — base64 or hot-linked — are dropped — and bare
    urls stay as inert plain text. ALLOWED_ATTR: [] keeps the builder
    contract of storing attribute-free markup.

    Storage contract: the legacy builder saved entity-encoded, attribute-free
    html with user-typed angle brackets swapped for the \ufe64/\ufe65 unicode
    look-alikes (trim, collapse whitespace runs, drop &nbsp;, encode). Tiptap
    output goes through the same pipeline in toStoredReadmeHtml, and stored
    values are decoded with decodeReadme before they reach the editor.
 */
export const sanitizeReadmeHtml = (html) => {
    return DOMPurify.sanitize(html, {
        ALLOWED_TAGS: PARAMETERS.README_ALLOWED_TAGS,
        ALLOWED_ATTR: []
    });
};

export const toStoredReadmeHtml = (editor_html) => {
    return encodeReadme(
        sanitizeReadmeHtml(editor_html)
            //user-typed angle brackets reach the sanitiser as &lt;/&gt; text
            //entities (real markup is raw tags at this point): swap them for
            //the same unicode look-alikes the legacy builder stored
            .replace(/&lt;/g, PARAMETERS.ANGLE_BRACKET_LOOKALIKES.open)
            .replace(/&gt;/g, PARAMETERS.ANGLE_BRACKET_LOOKALIKES.close)
            .replace(/\s\s+/g, ' ')
            .replace(/&nbsp;/g, '')
    );
};

export const fromStoredReadmeHtml = (stored_question) => {
    return decodeReadme(stored_question);
};
