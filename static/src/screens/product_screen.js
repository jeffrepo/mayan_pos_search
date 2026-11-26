/** @odoo-module **/

import { patch } from "@web/core/utils/patch";
import { ProductScreen } from "@point_of_sale/app/screens/product_screen/product_screen";
import { withInternalReference } from "@mayan_pos_search/utils/product_name";

patch(ProductScreen.prototype, {
    getProductName(product) {
        return withInternalReference(super.getProductName(...arguments), product.default_code);
    },
});
