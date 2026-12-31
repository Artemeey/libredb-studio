// src/console/bounds.ts
/**
* The console text's size in UTF-8 bytes, the unit every console bound is stated in.
*
* Counted from the UTF-16 code units without encoding the text: a code unit below 0x80 is one byte, below 0x800
* two, a surrogate pair four, and any other unit three, a lone surrogate included, because an encoder writes it
* as U+FFFD, which is three bytes.
*/
function utf8ByteLength(text) {
	let bytes = 0;
	for (let index = 0; index < text.length; index++) {
		const unit = text.charCodeAt(index);
		if (unit < 128) bytes += 1;
		else if (unit < 2048) bytes += 2;
		else if (unit >= 55296 && unit <= 56319 && (text.charCodeAt(index + 1) & 64512) === 56320) {
			bytes += 4;
			index++;
		} else bytes += 3;
	}
	return bytes;
}
/**
* Whether the text is longer than `limit` UTF-8 bytes. Every code unit is one to three bytes, so a text of more
* than `limit` units is over and one of at most a third of `limit` units is under, both without counting; only
* the texts in between are counted.
*/
function exceedsUtf8Bytes(text, limit) {
	if (text.length > limit) return true;
	if (text.length * 3 <= limit) return false;
	return utf8ByteLength(text) > limit;
}

export { exceedsUtf8Bytes, utf8ByteLength };