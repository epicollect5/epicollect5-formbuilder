import {describe, it, expect} from 'vitest';
import {getQuestionLabel, decodeReadme, encodeReadme} from '@/models/question-text.js';
import {sanitizeReadmeHtml, toStoredReadmeHtml, fromStoredReadmeHtml} from '@/vue/models/readme-sanitizer.js';

/*
    The readme storage contract, mirroring the legacy builder (decode on load,
    encode on save) and the mobile app's htmlDecode render policy. The test
    cases mirror tests/unit/utilities/utils-html-decode.spec.js in the
    mobile-app repo so both ends pin the same behaviour.
 */
describe('readme storage contract', () => {

    it('decodes entity-encoded markup once', () => {
        expect(decodeReadme('&lt;p&gt;Hello&lt;/p&gt;')).toBe('<p>Hello</p>');
    });

    it('leaves raw html untouched when decoding', () => {
        //textarea is RCDATA: tags are not parsed, only entities are decoded
        expect(decodeReadme('<p>Hello</p>')).toBe('<p>Hello</p>');
    });

    it('encodes markup the same way the legacy builder did', () => {
        expect(encodeReadme('<p>Hi & "there"</p>')).toBe('&lt;p&gt;Hi &amp; &quot;there&quot;&lt;/p&gt;');
    });

    it('round-trips through encode and decode', () => {
        const html = '<p>Hello <b>world</b></p>';

        expect(decodeReadme(encodeReadme(html))).toBe(html);
    });

    it('sanitises like the mobile app: anchors unwrap, images drop', () => {
        expect(sanitizeReadmeHtml('<p>See <a href="https://example.test">docs</a></p>')).toBe('<p>See docs</p>');
        expect(sanitizeReadmeHtml('<p>a</p><img src="data:image/png;base64,iVBORw0KGgo=">')).toBe('<p>a</p>');
        expect(sanitizeReadmeHtml('<p>a</p><img src="https://example.test/x.png">')).toBe('<p>a</p>');
        expect(sanitizeReadmeHtml('<p>Visit https://example.test</p>')).toBe('<p>Visit https://example.test</p>');
    });

    it('keeps the builder contract of attribute-free markup', () => {
        expect(sanitizeReadmeHtml('<p onclick="alert(1)" style="color:red">Hi</p>')).toBe('<p>Hi</p>');
        expect(sanitizeReadmeHtml('<script>alert(1)</script><p>Safe</p>')).toBe('<p>Safe</p>');
    });

    it('strips tags outside the legacy allowlist, keeping their text', () => {
        //explicit ALLOWED_TAGS (legacy README_ALLOWED_TAGS parity): anything
        //beyond p, br, b, strong, i, em, u goes, text content stays
        expect(sanitizeReadmeHtml('<div>boxed</div>')).toBe('boxed');
        expect(sanitizeReadmeHtml('<h3>Head</h3><table><tr><td>cell</td></tr></table>')).toBe('Headcell');
        expect(sanitizeReadmeHtml('<font face="Arial" size="3">Word</font>')).toBe('Word');
    });

    it('stores the edited html encoded, attribute-free, without links or images', () => {
        expect(toStoredReadmeHtml('<p>See <a href="https://example.test">docs</a></p>'))
            .toBe('&lt;p&gt;See docs&lt;/p&gt;');
        expect(toStoredReadmeHtml('<p>a</p><img src="data:image/png;base64,iVBORw0KGgo=">'))
            .toBe('&lt;p&gt;a&lt;/p&gt;');
        expect(toStoredReadmeHtml('<p onclick="x()">Hi</p>'))
            .toBe('&lt;p&gt;Hi&lt;/p&gt;');
    });

    it('collapses whitespace runs and drops &nbsp; like the legacy save path', () => {
        expect(toStoredReadmeHtml('<p>word&nbsp;gap</p>')).toBe('&lt;p&gt;wordgap&lt;/p&gt;');
        expect(toStoredReadmeHtml('<p>a   b</p>')).toBe('&lt;p&gt;a b&lt;/p&gt;');
    });

    it('returns an empty string for empty editor content', () => {
        expect(toStoredReadmeHtml('')).toBe('');
    });

    it('round-trips a stored value through the editor pipeline', () => {
        const stored = '&lt;p&gt;Hello &lt;b&gt;world&lt;/b&gt;&lt;/p&gt;';

        expect(toStoredReadmeHtml(fromStoredReadmeHtml(stored))).toBe(stored);
    });

    it('stores user-typed angle brackets as unicode look-alikes like the legacy builder', () => {
        //validation.js parity: typed < > must never be stored as entities or
        //markup, only as the \ufe64/\ufe65 look-alikes
        const stored = toStoredReadmeHtml('<p>a &lt; b &gt; c</p>');

        expect(stored).toBe('&lt;p&gt;a \ufe64 b \ufe65 c&lt;/p&gt;');

        //the look-alikes survive a re-save untouched (idempotent round trip)
        expect(toStoredReadmeHtml(fromStoredReadmeHtml(stored))).toBe(stored);
    });
});

describe('readme question label', () => {

    it('shows the plain text of an entity-encoded readme question', () => {
        const input = {type: 'readme', question: '&lt;p&gt;Hello &lt;b&gt;world&lt;/b&gt;&lt;/p&gt;'};

        expect(getQuestionLabel(input)).toBe('Hello world');
    });

    it('falls back to the readme label when empty', () => {
        expect(getQuestionLabel({type: 'readme', question: '&lt;p&gt;   &lt;/p&gt;'}))
            .toBe('Readme');
    });
});
