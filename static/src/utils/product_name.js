/** @odoo-module **/

export function withInternalReference(name, reference) {
    if (!reference) {
        return name;
    }
    const prefix = `[${reference}]`;
    if (name === prefix || name?.startsWith(`${prefix} `)) {
        return name;
    }
    return name ? `${prefix} ${name}` : prefix;
}
