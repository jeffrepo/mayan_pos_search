{
    "name": "Mayan POS - Búsqueda de socios y productos",
    "summary": "Código de socio y referencias internas en el punto de venta",
    "version": "18.0.1.0.0",
    "category": "Sales/Point of Sale",
    "author": "Mayan Golf",
    "license": "LGPL-3",
    "depends": ["point_of_sale", "mayangolf"],
    "assets": {
        "point_of_sale._assets_pos": [
            "mayan_pos_search/static/src/utils/product_name.js",
            "mayan_pos_search/static/src/models/res_partner.js",
            "mayan_pos_search/static/src/models/pos_order_line.js",
            "mayan_pos_search/static/src/screens/partner_list.js",
            "mayan_pos_search/static/src/screens/product_screen.js",
            "mayan_pos_search/static/src/xml/partner_list.xml",
        ],
    },
    "application": False,
    "installable": True,
}
