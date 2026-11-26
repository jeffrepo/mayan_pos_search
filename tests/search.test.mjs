import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import vm from "node:vm";

const addon = fileURLToPath(new URL("../", import.meta.url));
const odoo = process.env.ODOO_SOURCE_DIR;
assert.ok(odoo, "Set ODOO_SOURCE_DIR to an Odoo 18 source checkout.");

// Execute real Odoo methods and its patch utility. Only module declarations
// are removed; component lifecycle, ORM and browser services are not started.
function evaluate(context, filename, exports = []) {
    const source = readFileSync(filename, "utf8")
        .replace(/^import\b[\s\S]*?;\s*$/gm, "")
        .replace(/^export\s+(?=class |function |const |let )/gm, "");
    return vm.runInContext(`(() => {\n${source}\nreturn {${exports.join(",")}};\n})()`, context, {
        filename,
    });
}

function runtime(patched = true) {
    const context = vm.createContext({
        Base: class {},
        Component: class {},
        registry: { category: () => ({ add() {} }) },
    });
    for (const name of [
        "PartnerLine", "Dialog", "Input", "ActionpadWidget", "Numpad", "Orderline",
        "OrderWidget", "OrderSummary", "ProductCard", "CategorySelector", "ControlButtons",
        "ControlButtonsPopup", "CameraBarcodeScanner",
    ]) {
        context[name] = class {};
    }
    for (const [path, names] of [
        ["addons/web/static/src/core/utils/patch.js", ["patch"]],
        ["addons/web/static/src/core/utils/strings.js", ["unaccent"]],
        ["addons/point_of_sale/static/src/utils.js", ["constructFullProductName"]],
        ["addons/point_of_sale/static/src/app/models/res_partner.js", ["ResPartner"]],
        ["addons/point_of_sale/static/src/app/models/product_product.js", ["ProductProduct"]],
        ["addons/point_of_sale/static/src/app/models/pos_order_line.js", ["PosOrderline"]],
        ["addons/point_of_sale/static/src/app/screens/partner_list/partner_list.js", ["PartnerList"]],
        ["addons/point_of_sale/static/src/app/screens/product_screen/product_screen.js", ["ProductScreen"]],
    ]) {
        Object.assign(context, evaluate(context, join(odoo, path), names));
    }
    if (patched) {
        Object.assign(context, evaluate(context, join(addon, "static/src/utils/product_name.js"), ["withInternalReference"]));
        for (const path of ["models/res_partner", "models/pos_order_line", "screens/partner_list", "screens/product_screen"]) {
            evaluate(context, join(addon, `static/src/${path}.js`));
        }
    }
    return context;
}

const instance = (Class, values = {}) => Object.assign(Object.create(Class.prototype), values);
const ids = (records) => Array.from(records, (record) => record.id);
const plain = (value) => JSON.parse(JSON.stringify(value));

function partnerFixture(patched = true) {
    const ctx = runtime(patched);
    const partners = [
        { id: 1, name: "José Pérez", codigo_socio: 1836 },
        { id: 2, name: "Ana López", codigo_socio: 2836, phone: "+502 (5555) 1234" },
        { id: 3, name: "Cliente general", codigo_socio: 0 },
        { id: 4, name: "José Rodríguez", codigo_socio: 0, barcode: "ABC-4", email: "jose@example.com" },
    ].map((values) => instance(ctx.ResPartner, values));
    const calls = [];
    const list = instance(ctx.PartnerList, {
        state: { query: "", previousQuery: "", currentOffset: 0 },
        props: {},
        pos: {
            models: { "res.partner": { getAll: () => partners } },
            data: { async searchRead(...args) { calls.push(plain(args)); return []; } },
        },
    });
    return { ctx, partners, list, calls };
}

// Evaluate the domain sent to the data service to verify grouping/pagination.
// SQL type conversion itself is covered by test_pos_search.py in Odoo.
function matchesDomain(record, domain) {
    let index = 0;
    const next = () => {
        const token = domain[index++];
        if (token === "|" || token === "&") {
            const left = next();
            const right = next();
            return token === "|" ? left || right : left && right;
        }
        const [field, operator, value] = token;
        if (operator === "!=") return record[field] !== value;
        assert.equal(operator, "ilike");
        return String(record[field] || "").toLowerCase().includes(value.toLowerCase());
    };
    const result = next();
    assert.equal(index, domain.length, "all domain terms must be consumed");
    return result;
}

test("reproduce la ausencia del código en Odoo y permite códigos completos y parciales", () => {
    const before = partnerFixture(false);
    before.list.state.query = "1836";
    assert.deepEqual(ids(before.list.getPartners()), []);
    const { list } = partnerFixture();
    for (const [query, expected] of [["1836", [1]], ["836", [1, 2]], [" 1836 ", [1]]]) {
        list.state.query = query;
        assert.deepEqual(ids(list.getPartners()), expected);
    }
});

test("conserva nombres con acentos, teléfono, correo y coincidencias de código de barras", () => {
    const { list } = partnerFixture();
    for (const [query, expected] of [
        ["jose", [1, 4]], ["LÓPEZ", [2]], ["55551234", [2]],
        ["example.com", [4]], ["ABC-4", [4]],
    ]) {
        list.state.query = query;
        assert.deepEqual(ids(list.getPartners()), expected);
    }
});

test("un código vacío no agrega un cero ni texto false/undefined a la búsqueda", () => {
    const { ctx } = partnerFixture();
    for (const code of [0, false, undefined, null]) {
        const partner = instance(ctx.ResPartner, { name: "General", codigo_socio: code });
        assert.equal(partner.searchString, "General");
    }
});

test("Buscar más encuentra socios no cargados por código o nombre y respeta la paginación", async () => {
    const { list, calls } = partnerFixture();
    const remote = Array.from({ length: 35 }, (_, i) => ({ id: i + 100, name: `Socio ${i}`, codigo_socio: 9183600 + i }));
    list.pos.data.searchRead = async (model, domain, fields, options) => {
        calls.push({ model, fields, options });
        return remote.filter((record) => matchesDomain(record, domain)).slice(options.offset, options.offset + options.limit);
    };
    list.state.query = " 1836 ";
    assert.equal((await list.searchPartner()).length, 30);
    assert.equal((await list.searchPartner()).length, 5);
    assert.equal((await list.searchPartner()).length, 0);
    assert.deepEqual(calls.map((c) => c.options.offset), [0, 30, 35]);
    list.state.query = "Socio 34";
    assert.deepEqual(ids(await list.searchPartner()), [134]);
    assert.equal(calls.at(-1).options.offset, 0);
    assert.ok(calls.every((c) => c.model === "res.partner" && c.options.limit === 30));
});

test("el dominio remoto excluye el código cero y conserva los campos de búsqueda habituales", async () => {
    const { list, calls } = partnerFixture();
    list.state.query = "0";
    await list.getNewPartners();
    const domain = calls[0][1];
    assert.equal(matchesDomain({ name: "General", codigo_socio: 0 }, domain), false);
    assert.equal(matchesDomain({ name: "General", codigo_socio: 180 }, domain), true);
    assert.equal(matchesDomain({ name: "Cliente 0", codigo_socio: 0 }, domain), true);
    for (const field of ["name", "parent_name", "phone", "mobile", "email", "barcode", "street", "zip", "city", "state_id", "country_id", "vat"]) {
        assert.ok(domain.some((term) => Array.isArray(term) && term[0] === field), field);
    }
});

test("sin búsqueda delega al método nativo y permite extensiones de búsqueda telefónica", async () => {
    const { list, calls } = partnerFixture();
    await list.getNewPartners();
    assert.deepEqual(calls[0][1], []);
    list.getPhoneSearchTerms = () => ["phone_sanitized"];
    list.state.query = "1234";
    await list.getNewPartners();
    assert.ok(calls[1][1].some((term) => term[0] === "phone_sanitized"));
});

function productFixture() {
    const ctx = runtime();
    const products = [
        { id: 1, name: "Café", display_name: "Café", default_code: "BEB-001", barcode: "750123" },
        { id: 2, name: "Lomito", display_name: "Lomito", default_code: "ALI-020" },
        { id: 3, name: "Agua", display_name: "Agua", default_code: false },
    ].map((values) => instance(ctx.ProductProduct, { attribute_line_ids: [], active: true, available_in_pos: true, ...values }));
    const screen = instance(ctx.ProductScreen, {
        state: { currentOffset: 0 },
        pos: { config: {}, selectedCategory: null, models: { "product.product": { getAll: () => products } } },
    });
    return { ctx, products, screen };
}

test("el catálogo muestra referencia y nombre sin duplicados y conserva productos sin referencia", () => {
    const { products, screen } = productFixture();
    assert.equal(screen.getProductName(products[0]), "[BEB-001] Café");
    assert.equal(screen.getProductName(products[2]), "Agua");
    products[0].display_name = "[BEB-001] Café";
    assert.equal(screen.getProductName(products[0]), "[BEB-001] Café");
    products[0].attribute_line_ids = [{ product_template_value_ids: [{ id: 1 }, { id: 2 }] }];
    assert.equal(screen.getProductName(products[0]), "[BEB-001] Café");
});

test("el nombre de la línea conserva variantes y atributos personalizados sin modificar el producto", () => {
    const { ctx, products } = productFixture();
    const line = instance(ctx.PosOrderline, {
        product_id: products[0],
        attribute_value_ids: [{ id: 1, name: "Grande", is_custom: false }, { id: 2, name: "Texto", is_custom: true, attribute_id: { name: "Mensaje" } }],
        custom_attribute_value_ids: [{ custom_product_template_attribute_value_id: { id: 2 }, custom_value: "Sin azúcar" }],
    });
    line.set_full_product_name();
    assert.equal(line.get_full_product_name(), "[BEB-001] Café (Grande, Mensaje: Texto: Sin azúcar)");
    assert.equal(products[0].name, "Café");
    assert.equal(products[0].display_name, "Café");
    line.full_product_name = line.get_full_product_name();
    assert.equal(line.get_full_product_name(), line.full_product_name);
    line.product_id = products[2];
    line.full_product_name = "Agua";
    assert.equal(line.get_full_product_name(), "Agua");
});

test("la búsqueda nativa encuentra productos por nombre, referencia completa/parcial y código de barras", () => {
    const { screen } = productFixture();
    for (const [query, expected] of [["cafe", [1]], ["beb-001", [1]], ["020", [2]], ["750123", [1]], ["agua", [3]]]) {
        assert.deepEqual(ids(screen.getProductsBySearchWord(query)), expected);
    }
});

test("la búsqueda remota de productos mantiene referencia, paginación y categorías permitidas", async () => {
    const { screen, products } = productFixture();
    const calls = [];
    let processed;
    screen.pos.searchProductWord = "ALI-020";
    screen.state.currentOffset = 30;
    screen.pos.config = {
        limit_categories: true,
        iface_available_categ_ids: [{ getAllChildren: () => [{ id: 7 }, { id: 8 }] }],
    };
    screen.pos.setSelectedCategory = (id) => assert.equal(id, 0);
    screen.pos.data = {
        fields: { "product.product": ["id", "name", "default_code"] },
        async searchRead(...args) { calls.push(plain(args)); return [products[1]]; },
    };
    screen.pos.processProductAttributesByProducts = async (records) => { processed = records; };
    assert.deepEqual(ids(await screen.loadProductFromDB()), [2]);
    const [model, domain, , options] = calls[0];
    assert.equal(model, "product.product");
    for (const term of [["default_code", "ilike", "ALI-020"], ["available_in_pos", "=", true], ["sale_ok", "=", true], ["pos_categ_ids", "in", [7, 8]]]) {
        assert.ok(domain.some((value) => JSON.stringify(value) === JSON.stringify(term)));
    }
    assert.equal(options.offset, 30);
    assert.equal(options.limit, 30);
    assert.deepEqual(ids(processed), [2]);
});

test("la búsqueda local conserva la restricción de categorías configuradas", () => {
    const { screen, products } = productFixture();
    const allowed = { getAllChildren: () => [{ id: 7 }] };
    screen.pos.config = { limit_categories: true, iface_available_categ_ids: [allowed] };
    screen.pos.session = {};
    screen.pos.models["product.product"].getBy = () => [products[0]];
    screen.pos.models["product.product"].filter = (predicate) => products.filter(predicate);
    assert.deepEqual(ids(screen.getProductsBySearchWord("ALI-020")), []);
    assert.deepEqual(ids(screen.getProductsBySearchWord("BEB-001")), [1]);
});
