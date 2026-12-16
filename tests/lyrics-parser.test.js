import test from 'node:test';
import assert from 'node:assert/strict';

import {
    cleanTitle,
    parseLrc,
    parseLrcOffset,
    titleVariants,
} from '../lyrics/lyrics-parser.js';

test('parseLrc parses decimal timestamps and sorts lines', () => {
    const lines = parseLrc(
        '[00:12.50]second line\n[00:03.25]first line'
    );

    assert.deepEqual(lines, [
        {t: 3.25, text: 'first line'},
        {t: 12.5, text: 'second line'},
    ]);
});

test('parseLrc expands multiple timestamps on one line', () => {
    const lines = parseLrc('[00:01.00][00:02.50]repeat');

    assert.deepEqual(lines, [
        {t: 1, text: 'repeat'},
        {t: 2.5, text: 'repeat'},
    ]);
});

test('parseLrc ignores metadata and untimed lines', () => {
    assert.deepEqual(
        parseLrc('[ar:Artist]\nuntimed text\n[00:01.00]timed'),
        [{t: 1, text: 'timed'}]
    );
});

test('parseLrcOffset reads positive and negative offsets in seconds', () => {
    assert.equal(parseLrcOffset('[offset:250]'), 0.25);
    assert.equal(parseLrcOffset('[offset:-120]'), -0.12);
    assert.equal(parseLrcOffset('[ar:Artist]'), 0);
});

test('cleanTitle removes common soundtrack suffixes', () => {
    assert.equal(cleanTitle('Song Name (From "Film")'), 'Song Name');
    assert.equal(cleanTitle('Song Name - From Film'), 'Song Name');
});

test('titleVariants adds a simplified variant without duplicates', () => {
    assert.deepEqual(
        titleVariants('Song Name - Female Version'),
        ['Song Name - Female Version', 'Song Name']
    );
    assert.deepEqual(titleVariants('Simple Song'), ['Simple Song']);
});
