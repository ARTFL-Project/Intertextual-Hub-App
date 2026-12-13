// The text a screen reader reads: no aria-hidden parts, spaces normalised
export function spoken(wrapper) {
    const copy = wrapper.element.cloneNode(true);
    copy.querySelectorAll("[aria-hidden=true]").forEach((el) => el.remove());
    return copy.textContent.replace(/\s+/g, " ").trim();
}
