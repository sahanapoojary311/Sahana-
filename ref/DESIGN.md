# DESIGN.md --- Premium Editorial Fashion E-commerce

> **Document purpose:** Primary visual and UX blueprint for designing a
> premium fashion e-commerce storefront.\
> **Reference analysed:** Uploaded VELOURA fashion-store screenshot (736
> × 1307 px).\
> **Status:** Design specification; no implementation code is included.\
> **Working category assumption:** Fashion, clothing, footwear, bags and
> accessories. Replace category-specific content and imagery if the
> actual store sells something else.

------------------------------------------------------------------------

## 0. Reference analysis: evidence, estimates and assumptions

### 0.1 What is directly visible

The screenshot depicts a long, vertically composed desktop-style
storefront for "VELOURA --- TIMELESS ELEGANCE". Its visible sequence is:

1.  Narrow terracotta announcement strip with shipping/returns/delivery
    messages and directional controls.
2.  Pale warm header with category navigation, centred wordmark, and
    search/account/wishlist/cart icons.
3.  Large editorial hero: collection label, oversized two-line serif
    headline, short supporting copy, terracotta call-to-action, fashion
    model photography and seasonal graphic.
4.  "Shop by Category" row with circular icon tiles and labels.
5.  "Best Sellers" product grid with five visible cards, product
    photography, wishlist hearts, a "NEW" badge, names, prices and
    colour swatches.
6.  Centred "View All Products" action.
7.  Two-part promotional region: terracotta editorial campaign panel and
    a light newsletter/discount promotion panel with photography.
8.  Customer testimonial section with heading, three review columns,
    quotation marks, small customer portraits, names and star ratings.
9.  Newsletter signup area with botanical illustration, envelope
    graphic, heading, copy, email field and subscribe button.
10. Terracotta multi-column footer with brand description, social icons,
    shop links, customer-care links, company links and contact
    information.
11. Darker footer-bottom strip with copyright, legal links and payment
    marks.

The visual palette is warm and restrained. Large fashion imagery carries
much of the emotional storytelling. Product cards are relatively simple
and functional. Serif display typography contrasts with small uppercase
navigation and supporting labels.

### 0.2 What is estimated

The source is a flattened screenshot, not a design file. The following
are **starting estimates**, not measured source values:

-   Colour HEX values in Section 2.
-   Font families and font-size values in Section 3.
-   Spacing scale, container widths, card ratios and component
    dimensions.
-   Breakpoints and responsive transformations.
-   Border thickness, radius, shadow values and animation timings.
-   Hover, focus, drawer, carousel and menu behaviour.

### 0.3 What cannot be established from the screenshot

The screenshot does not prove the existence or exact behaviour of:

-   Dropdown or mega menus.
-   Sticky or fixed header behaviour.
-   Search autocomplete.
-   Product quick-view, image swapping or hover states.
-   Cart drawer, wishlist persistence or checkout steps.
-   Carousel autoplay or slide transition behaviour.
-   Mobile navigation and responsive breakpoints.
-   Keyboard interactions, screen-reader labels, contrast compliance or
    reduced-motion support.
-   Actual font files, image sources, asset dimensions or frontend
    technology.

These are recommended behaviours in this specification, not claims about
the reference implementation.

------------------------------------------------------------------------

## 1. Design philosophy and visual direction

### 1.1 Design concept

**Working direction: Modern Heritage / Editorial Luxury.**

Create a fashion storefront that feels like a refined boutique or
contemporary fashion magazine while remaining easy to shop. The
interface should be calm, tactile, warm and confident---not overly
decorative, crowded or trend-dependent.

### 1.2 Design principles

1.  **Editorial first, commerce always:** Use strong campaign imagery
    and expressive headlines, but keep product discovery, prices and
    purchase actions clear.
2.  **Warm minimalism:** Prefer warm ivory surfaces and terracotta
    accents over stark white and saturated colours.
3.  **Typography as identity:** Use an elegant serif for brand and
    editorial moments, paired with a highly legible sans-serif for
    navigation, product information and controls.
4.  **Photography carries emotion:** Use consistent, art-directed
    imagery with natural light, warm neutrals and uncluttered
    compositions.
5.  **Quiet interactions:** Use subtle motion, fine borders and
    restrained hover states. Avoid excessive bounce, glow, parallax or
    animation.
6.  **Consistent shopping patterns:** Product cards, filters, variant
    selectors, cart actions and checkout controls should behave
    predictably.
7.  **Mobile clarity:** Preserve the premium character on smaller
    screens without shrinking the desktop layout into an unusable
    miniature.

### 1.3 Brand personality

-   Sophisticated
-   Warm
-   Timeless
-   Modern
-   Feminine-leaning in the reference, but adaptable
-   Approachable rather than intimidating
-   Premium without visual excess

### 1.4 Do not copy blindly

Use the reference as a design-language source, not as a template to
reproduce pixel-for-pixel. Create a distinct brand name, logo,
copywriting, photography, product assortment, icon artwork and campaign
concepts. Do not reuse VELOURA's identity or the screenshot's exact
product assets.

------------------------------------------------------------------------

## 2. Complete colour palette

All values below are **estimated design tokens inspired by the
screenshot**. Validate them against the final brand identity and check
contrast before release.

### 2.1 Core palette

  ----------------------------------------------------------------------------
  Token                                              HEX Intended use
  ------------------------- ---------------------------- ---------------------
  `color-ivory`                                `#F8F1EB` Main page background

  `color-cream`                                `#F2E7DE` Alternate section
                                                         background

  `color-paper`                                `#FFFDFC` Cards, inputs and
                                                         clean surfaces

  `color-terracotta`                           `#A7472F` Primary buttons,
                                                         footer and brand
                                                         accent

  `color-terracotta-dark`                      `#853A29` Hover/pressed accent
                                                         and footer-bottom

  `color-rust-soft`                            `#C4775F` Secondary accent and
                                                         decorative details

  `color-sand`                                 `#DCC7B7` Subtle borders and
                                                         muted surfaces

  `color-taupe`                                `#92796C` Secondary text and
                                                         muted icons

  `color-ink`                                  `#292321` Main text and
                                                         headings

  `color-muted`                                `#6F625C` Supporting text

  `color-white`                                `#FFFFFF` Text on dark accent
                                                         surfaces where
                                                         contrast passes
  ----------------------------------------------------------------------------

### 2.2 Functional colours

  Token                     HEX Use
  ----------------- ----------- ------------------------------------
  `color-success`     `#356B50` Successful action/status
  `color-warning`     `#9A641D` Caution or limited-stock notice
  `color-error`       `#A33A32` Form errors and destructive states
  `color-info`        `#47677A` Informational status

Functional colours should be used sparingly and should not replace the
core brand palette.

### 2.3 Colour usage guidance

-   Main canvas: ivory.
-   Alternate content bands: cream or paper.
-   Main action: terracotta with a sufficiently contrasting label.
-   Footer: terracotta-dark or terracotta.
-   Main text: ink, not pure black.
-   Secondary labels: muted taupe/grey-brown.
-   Borders: sand at low visual emphasis.
-   Avoid large areas of bright red, pure black or cold blue unless the
    brand later requires them.

### 2.4 Gradient guidance

The screenshot appears predominantly flat-colour and photographic rather
than gradient-led. If gradients are used, keep them extremely subtle:

-   Warm ivory-to-cream wash for a campaign background.
-   A restrained dark overlay on hero imagery only when text needs
    improved legibility.
-   No neon gradients, strong glow gradients or prominent glassmorphism.

### 2.5 Contrast

Do not assume the estimated palette automatically meets WCAG contrast
requirements. Check every text/background pairing. Body text should
target at least 4.5:1 contrast; large text should target at least 3:1.
Use a darker terracotta or ink for small text where needed.

------------------------------------------------------------------------

## 3. Typography system

The screenshot visibly uses a high-contrast editorial serif for major
headings and a compact sans-serif for navigation, labels and body copy.
Exact fonts are not identifiable from the screenshot.

### 3.1 Recommended font pairing

**Preferred starting pair:** - Display/headings: `Cormorant Garamond` or
`Playfair Display`. - Body/UI: `DM Sans` or `Manrope`.

Use only two primary families unless a clear brand reason justifies a
third.

### 3.2 Type roles

  -------------------------------------------------------------------------------
  Role               Suggested             Weight         Desktop Mobile estimate
                     family                              estimate 
  ------------------ ------------ --------------- --------------- ---------------
  Brand wordmark     Display                  500       30--38 px       24--30 px
                     serif                                        

  Hero headline      Display             400--500       58--76 px       40--48 px
                     serif                                        

  Section heading    Display                  500       26--34 px       23--28 px
                     serif                                        

  Editorial          Display                  400       22--28 px       20--24 px
  subheading         serif                                        

  Body copy          Sans-serif               400       14--16 px       14--15 px

  Product title      Sans-serif               500       13--15 px       13--14 px

  Product price      Sans-serif               500       13--14 px       13--14 px

  Navigation         Sans-serif               500       10--12 px       12--14 px

  Eyebrow/overline   Sans-serif          500--600       10--12 px       10--11 px

  Fine print         Sans-serif               400       11--12 px       11--12 px
  -------------------------------------------------------------------------------

All sizes are estimates and should be tuned after real content is added.

### 3.3 Typographic behaviour

-   Hero headlines: compact line-height around 0.95--1.05; avoid overly
    tight clipping.
-   Section headings: elegant, moderate line-height around 1.1--1.2.
-   Body copy: line-height around 1.45--1.65.
-   Product information: concise, consistent and easy to scan.
-   Navigation and eyebrow labels: uppercase with modest letter spacing,
    approximately 0.06--0.12em.
-   Avoid long passages in all caps.
-   Use italic serif selectively for a highlighted word or phrase, not
    for every heading.

### 3.4 Text hierarchy

Maintain a clear order: 1. Brand / page identity. 2. Hero or page title.
3. Section title. 4. Product name and price. 5. Supporting description.
6. Metadata, labels and legal copy.

Do not use font size alone to establish hierarchy; combine size, weight,
spacing and colour.

------------------------------------------------------------------------

## 4. Spacing and layout system

All measurements in this section are **estimated implementation
tokens**, not measurements extracted from the image.

### 4.1 Spacing scale

Use a consistent 4 px base rhythm:

  Token          Value
  ------------ -------
  `space-1`       4 px
  `space-2`       8 px
  `space-3`      12 px
  `space-4`      16 px
  `space-5`      20 px
  `space-6`      24 px
  `space-8`      32 px
  `space-10`     40 px
  `space-12`     48 px
  `space-16`     64 px
  `space-20`     80 px
  `space-24`     96 px

### 4.2 Container and grid

-   Maximum desktop content width: approximately 1280--1360 px.
-   Standard desktop side gutters: 40--64 px, responsive to viewport.
-   Tablet side gutters: 24--32 px.
-   Mobile side gutters: 16--20 px.
-   Use a 12-column conceptual grid for large-screen editorial layouts.
-   Use consistent horizontal alignment between section headings,
    product grids and content blocks.
-   Avoid edge-to-edge text blocks; full-bleed imagery may extend to the
    viewport edge.

### 4.3 Section rhythm

-   Desktop section padding: approximately 48--80 px vertical.
-   Tablet section padding: approximately 40--56 px.
-   Mobile section padding: approximately 32--44 px.
-   Compact utility/header bands should use smaller vertical spacing.
-   Separate sections through background changes, whitespace or a subtle
    divider---not heavy card borders around everything.

### 4.4 Alignment

-   Hero text should align to a consistent content edge.
-   Category icons and labels should be centred.
-   Product cards should share equal widths and consistent information
    alignment.
-   Promotional columns should align vertically at their shared
    boundary.
-   Footer columns should align to a consistent baseline and grid.

------------------------------------------------------------------------

## 5. Page structure and section layouts

### 5.1 Homepage order

Recommended order, adapted from the screenshot:

1.  Announcement bar.
2.  Main navigation/header.
3.  Hero campaign.
4.  Shop-by-category navigation.
5.  Best sellers / featured products.
6.  Primary "view all" action.
7.  Editorial campaign and promotional offer.
8.  Customer reviews / trust section.
9.  Newsletter signup.
10. Footer and legal/payment strip.

### 5.2 Announcement bar

-   Full-width terracotta strip.
-   Short, rotating or static messages: shipping threshold, easy
    returns, delivery coverage.
-   Small sans-serif uppercase text.
-   Optional left/right controls only if it is genuinely a carousel.
-   Ensure the message is readable and not too fast if it rotates.
-   Do not rely on animation to communicate essential delivery
    information.

### 5.3 Hero campaign

-   Large, wide visual with editorial fashion photography.
-   Text block placed over a calm area of the image or in a defined
    adjacent panel.
-   Small collection eyebrow above a large serif headline.
-   One short supporting statement.
-   One clear primary CTA.
-   Optional seasonal badge/graphic as a decorative detail.
-   Use a carefully art-directed image with enough negative space for
    text.
-   If text overlays the image, provide a contrast-safe surface or
    overlay.
-   Desktop image composition should retain the model/product focal
    point when cropped.
-   On mobile, stack text and image or use a deliberate portrait crop;
    never allow the headline to obscure the subject.

### 5.4 Shop-by-category section

-   Centred serif section title with restrained divider ornaments.
-   Circular or softly rounded icon containers.
-   One category icon per item, using a consistent line weight.
-   Short labels below icons.
-   Desktop: one horizontal row where space allows.
-   Tablet/mobile: horizontally scrollable category rail or compact
    two-row grid.
-   Make each category item a large, accessible tap target.

### 5.5 Best sellers / product collection

-   Clear section title.
-   Desktop target: five cards across where container width allows; four
    cards may be preferable on narrower desktop screens.
-   Tablet: two or three columns depending on available width.
-   Mobile: two columns for standard product browsing; a horizontal
    carousel may be used for a curated featured row.
-   Use consistent image ratio and crop treatment.
-   Product image is the primary visual; product name, price and
    variants remain legible below.
-   Wishlist control should not obscure the product.
-   New/sale labels should be small and restrained.
-   Add a clear "View all products" action after the collection.

### 5.6 Promotional editorial region

-   Desktop: two balanced panels or an intentional asymmetrical split.
-   One panel may use terracotta as a solid brand field with serif copy
    and CTA.
-   The other may use a warm image-led background and offer copy.
-   Maintain readable copy and one main action per panel.
-   Avoid competing offers or too many buttons.
-   Mobile: stack panels; keep each campaign self-contained.

### 5.7 Testimonials

-   Warm paper/ivory background.
-   Centred serif section heading.
-   Three columns on wide desktop, two on tablet, one or horizontally
    scrollable cards on mobile.
-   Each review should include short copy, customer name and optional
    verified status.
-   Use star icons only when the rating is genuine and sourced.
-   Customer portraits are optional; use consented, authentic assets
    only.
-   Do not fabricate customer reviews, identities or ratings.

### 5.8 Newsletter

-   Separate warm-toned band.
-   Decorative botanical or brand illustration can sit to one side.
-   Heading, concise benefit statement and email input.
-   One clearly labelled subscribe button.
-   Explain what subscribers receive and link to the privacy policy.
-   Include validation, success and error states.

### 5.9 Footer

Recommended groups: - Brand mark and short brand statement. - Shop
links. - Customer care / order support. - About / company. - Contact
details and social links. - Bottom strip for copyright, legal links and
accepted payment methods.

On mobile, use collapsible footer groups if the footer becomes
excessively tall. Contact information must remain easy to find.

------------------------------------------------------------------------

## 6. Navigation and header design

### 6.1 Desktop header

The reference shows a three-part arrangement: - Left: category
navigation. - Centre: brand wordmark and small tagline. - Right: search,
account, wishlist and cart icons.

Recommended behaviour: - Keep the wordmark visually central. - Use
consistent icon size and spacing. - Provide accessible text labels for
icon-only actions. - Indicate cart quantity with a small badge. - Use a
subtle bottom border or background separation if needed. - Header may
become sticky after scroll, but this is an inferred enhancement, not
visible behaviour.

### 6.2 Navigation labels

Use short, familiar categories such as: - New In - Shop - Dresses -
Clothing - Bags - Shoes - Accessories - Sale

Only show categories that actually exist in the catalogue.

### 6.3 Menus

Recommended menu behaviour: - Desktop: hover and click support for
dropdowns; click must work for touch and keyboard. - Mega menu:
optional, only when category depth justifies it. - Mobile: menu icon
opens a full-height or large side navigation drawer. - Use clear close
controls, focus management and Escape-key support. - Do not hide
important navigation solely behind hover.

### 6.4 Search, account, wishlist and cart

-   Search opens a prominent search field or search panel.
-   Search results should support useful suggestions and clear empty
    states.
-   Account icon opens sign-in/account routes.
-   Wishlist icon opens saved items.
-   Cart icon opens cart page or side drawer; the choice should be
    consistent throughout.
-   Use clear count badges and avoid relying on colour alone to indicate
    status.

------------------------------------------------------------------------

## 7. Product cards and product display system

### 7.1 Product card structure

1.  Product image.
2.  Optional status badge (New, Sale, Best Seller).
3.  Wishlist action.
4.  Product name.
5.  Price and optional original price.
6.  Colour swatches or variant indicators.
7.  Optional quick-add control, if it does not clutter the card.

### 7.2 Image treatment

-   Consistent image aspect ratio: estimated 4:5 portrait for apparel.
-   Use object-fit/cover behaviour conceptually, with editorially chosen
    focal points.
-   Keep image backgrounds and lighting consistent within a collection.
-   Product should occupy a similar proportion of each image.
-   Do not crop off important garment details, footwear or bag handles.
-   Use separate lifestyle and clean product images where useful.

### 7.3 Card appearance

-   Default: no heavy shadow; use the page background and whitespace to
    define cards.
-   Corners: square or very subtly rounded, approximately 0--4 px.
-   Border: none or a very light neutral border.
-   Wishlist: small outlined heart in a clear corner with sufficient hit
    area.
-   Badge: compact uppercase label with strong text contrast.
-   Product information area: consistent padding and text alignment.

### 7.4 Product card interactions

Recommended, inferred behaviours: - Hover: image swap to a secondary
product view where available. - Hover: subtle image scale, approximately
1.02--1.04 maximum. - Wishlist: immediate state change with accessible
confirmation. - Quick add: opens a variant selector when size/colour
selection is required. - Clicking the image or title opens the product
detail page. - On touch devices, all key actions must be visible or
reachable without hover.

### 7.5 Product detail page

Recommended content hierarchy: - Breadcrumbs. - Image gallery with
thumbnails. - Product title and price. - Colour and size selectors. -
Size guide where relevant. - Stock/availability message. - Quantity
selector if needed. - Primary Add to Cart action. - Delivery/returns
summary. - Product description, materials, care and fit information. -
Reviews and related products.

Keep purchase controls visible and easy to reach on mobile. A sticky
add-to-cart bar can be considered, provided it does not cover content or
accessibility controls.

------------------------------------------------------------------------

## 8. Buttons, badges, icons and UI components

### 8.1 Button hierarchy

**Primary button** - Terracotta fill. - Light text with verified
contrast. - Compact uppercase or sentence-case label. - Estimated
height: 44--50 px. - Horizontal padding: 20--28 px. - Square or subtly
rounded corners: 0--4 px.

**Secondary button** - Transparent or paper background. - Terracotta/ink
text. - Thin terracotta or sand border. - Same height as primary button.

**Text link** - No filled background. - Underline or subtle colour shift
on hover/focus. - Use for low-emphasis navigation and supporting
actions.

### 8.2 Button states

Specify all states: - Default. - Hover. - Keyboard focus. -
Pressed/active. - Disabled. - Loading. - Success where appropriate.

Do not communicate disabled or selected states through colour alone.

### 8.3 Badges

-   Small, rectangular or softly rounded.
-   Use sparingly: New, Sale, Best Seller, Low Stock.
-   Avoid multiple badges competing on one product.
-   Ensure text remains readable at small sizes.

### 8.4 Icons

-   Use one consistent icon family and stroke weight.
-   Prefer simple outline icons for search, account, heart, bag/cart,
    menu and close.
-   Category illustrations may have a slightly more decorative line-art
    style but must feel related.
-   Keep icons visually balanced and avoid mixing filled, outline and
    hand-drawn styles without a clear system.
-   Provide accessible names for interactive icons.

### 8.5 Form controls

-   Paper/ivory input surface.
-   Thin sand border.
-   Clear label above or associated with each field.
-   Visible focus ring.
-   Error text next to the relevant field.
-   Do not use placeholder text as the only label.
-   Provide clear success feedback after newsletter signup and checkout
    actions.

------------------------------------------------------------------------

## 9. Backgrounds, gradients, shadows, glass effects and depth

### 9.1 Surfaces

The reference relies on warm flat surfaces, imagery and colour bands.
Continue that restrained approach: - Main surface: ivory. - Alternate
surface: cream. - Card surface: paper. - Footer surface: terracotta. -
Avoid excessive nested cards.

### 9.2 Borders

-   Use thin, low-contrast sand borders for inputs, separators and
    selected controls.
-   Estimated border thickness: 1 px.
-   Avoid thick outlines around every product tile.

### 9.3 Shadows

The screenshot does not clearly establish a shadow system.
Recommended: - Default cards: no visible shadow or extremely subtle
shadow. - Dropdowns/drawers: soft shadow for separation. - Modal:
moderate soft shadow and a darkened backdrop. - Avoid hard, dark,
floating-card shadows.

### 9.4 Glassmorphism and glow

Not a defining feature of the reference. Do not introduce prominent
glass panels, neon glow, blurred floating navigation or glossy effects.
A light translucent overlay may be used for a menu over imagery only if
readability remains strong.

### 9.5 Depth

Create depth through: - Layered photography. - Warm colour-blocked
sections. - Clear spacing and typography. - Subtle overlays where
needed. - Restrained elevation for overlays and drawers.

------------------------------------------------------------------------

## 10. Animation and interaction specifications

No animation is directly verifiable from the static screenshot. The
following are recommended interaction specifications.

### 10.1 Motion principles

-   Motion should clarify cause and effect.
-   Keep transitions short and calm.
-   Avoid animation that delays shopping.
-   Respect reduced-motion preferences.
-   Avoid autoplaying motion that cannot be paused when it is
    substantial or distracting.

### 10.2 Suggested timings

  Interaction            Suggested duration Easing
  -------------------- -------------------- -------------
  Button hover                  150--200 ms Ease-out
  Icon state                    150--200 ms Ease-out
  Product image swap            200--300 ms Ease-in-out
  Dropdown/menu                 180--240 ms Ease-out
  Cart drawer                   250--320 ms Ease-in-out
  Scroll reveal                 350--500 ms Ease-out
  Accordion                     200--250 ms Ease-in-out

These are recommended estimates; tune them through usability testing.

### 10.3 Recommended interactions

-   Announcement message change: gentle fade, if rotating.
-   Header: subtle background/border change on scroll if sticky.
-   Navigation: clean dropdown reveal.
-   Category tiles: slight colour or icon emphasis on hover/focus.
-   Product cards: optional secondary image reveal.
-   Wishlist: heart state transition and confirmation.
-   Add to cart: button feedback plus cart count update; optional cart
    drawer.
-   Product gallery: thumbnail selection and image zoom.
-   Variant selection: clear selected state and availability feedback.
-   Newsletter: inline validation and success message.
-   Scroll reveal: subtle fade/translate only; content must remain
    accessible without animation.

### 10.4 Interaction requirements

-   All interactive controls must work with keyboard and touch.
-   Hover must never be the only way to access an action.
-   Avoid unexpected navigation when a user selects a product variant.
-   Prevent duplicate cart submissions during loading.
-   Give clear feedback for errors, out-of-stock variants and successful
    actions.

------------------------------------------------------------------------

## 11. Responsive design rules and breakpoints

The screenshot does not show responsive states. The following are
**proposed breakpoints**, to be adjusted based on actual content and
device testing.

  ---------------------------------------------------------------------------
  Name                                      Viewport Recommended layout
  --------------------- ---------------------------- ------------------------
  Small mobile                              ≤ 375 px Compact single-column
                                                     sections; two-column
                                                     product grid only if
                                                     cards remain usable

  Mobile                                 376--767 px Mobile header, stacked
                                                     campaigns, two-column
                                                     products

  Tablet                                768--1023 px Reduced navigation,
                                                     two/three-column
                                                     products, stacked or
                                                     balanced promotions

  Desktop                              1024--1439 px Full navigation,
                                                     three/four/five-column
                                                     product grid as space
                                                     permits

  Large desktop                            ≥ 1440 px Constrained content
                                                     width, generous gutters,
                                                     larger editorial imagery
  ---------------------------------------------------------------------------

Use content-driven breakpoints where navigation or cards become cramped;
do not treat these values as mandatory device categories.

### 11.1 Responsive rules

-   Avoid horizontal page overflow.
-   Keep product images consistent within each grid.
-   Scale hero typography fluidly.
-   Reposition hero text if the desktop crop becomes unsuitable.
-   Reduce product columns before reducing text to unreadable sizes.
-   Keep touch targets large enough.
-   Ensure footer and forms do not become cramped.
-   Avoid hiding key product information on mobile.

------------------------------------------------------------------------

## 12. Mobile-specific UI/UX behaviour

### 12.1 Header

-   Brand mark centred or aligned in a clear compact layout.
-   Menu control on one side.
-   Search and cart on the other; account/wishlist may be inside menu if
    space is limited.
-   Avoid squeezing desktop category links into a tiny row.
-   Sticky header is optional; ensure it does not consume too much
    vertical space.

### 12.2 Hero

-   Use a mobile-specific portrait crop when available.
-   Place text above or below the image if overlay readability is weak.
-   Keep headline to a manageable number of lines.
-   CTA should be prominent and comfortably tappable.

### 12.3 Category navigation

-   Horizontal scroll rail or two-row grid.
-   Make the scroll affordance understandable.
-   Do not make tiny circular icons the only tap targets; the full
    label/item should be interactive.

### 12.4 Product grid

-   Usually two columns.
-   Maintain readable title and price.
-   Keep wishlist and badges clear of image focal points.
-   Provide a visible quick-add action or clear route to product
    details.
-   Avoid hover-only functionality.

### 12.5 Cart and checkout

-   Use a dedicated cart page or accessible drawer.
-   Keep quantity controls and remove actions distinct.
-   Present shipping, discounts, subtotal and total transparently.
-   Use a clear step order in checkout.
-   Make form fields full-width and labels persistent.
-   Do not make checkout depend on tiny icon controls.

### 12.6 Mobile footer

-   Stack brand and footer groups.
-   Use accordions for long link lists if necessary.
-   Keep contact, returns and privacy links discoverable.
-   Ensure social icons have accessible labels.

------------------------------------------------------------------------

## 13. Image and asset guidelines

### 13.1 Photography direction

The screenshot uses warm, polished fashion imagery. Build a consistent
art direction: - Soft natural or studio light. - Warm neutral colour
grading. - Cream, stone, beige, muted brown and terracotta-compatible
backgrounds. - Editorial model poses and natural movement. - Clean
product photography for catalogue images. - Consistent camera distance
and crop within each product collection. - Avoid mixing heavily filtered
images with flat, cool or low-resolution assets.

### 13.2 Asset categories

Prepare distinct assets for: - Homepage hero. - Category
thumbnails/icons. - Product primary images. - Product alternate/detail
images. - Editorial campaign panels. - Promotional/newsletter imagery. -
Testimonial portraits, only with permission. - Brand mark and social
icons.

### 13.3 Image ratios

Suggested starting ratios: - Hero: 16:7 to 16:9 desktop; portrait or 4:5
mobile crop. - Apparel product cards: 4:5. - Bags/accessories: 1:1 or
4:5, chosen consistently per collection. - Category thumbnails: 1:1. -
Campaign panels: 4:5 or wide crop depending on layout. - Customer
portraits: 1:1.

These are guidance, not source measurements.

### 13.4 Image quality and performance

-   Use appropriately sized responsive images.
-   Prefer modern formats such as AVIF or WebP where supported.
-   Provide descriptive alternative text for meaningful product images.
-   Decorative imagery should not create redundant screen-reader output.
-   Lazy-load below-the-fold imagery.
-   Prioritise the hero image and avoid layout shifts by reserving image
    dimensions.
-   Do not use placeholder stock photos as final brand assets.

### 13.5 Licensing and authenticity

Use owned, licensed or properly permitted photography and illustrations.
Do not reuse the screenshot's model/product photos or another brand's
assets without permission.

------------------------------------------------------------------------

## 14. Component design specifications

Create a coherent component library with shared visual rules.

  Component            Required variants/states
  -------------------- ------------------------------------------------
  Announcement bar     Static, rotating, dismissible if needed
  Desktop header       Default, sticky (optional), scrolled
  Mobile header        Default, menu open, search open
  Navigation item      Default, hover, focus, active
  Mega/dropdown menu   Closed, open, keyboard-focused
  Hero                 Image-left, image-right, overlay, mobile stack
  Section heading      Centred, left-aligned, with divider
  Category tile        Default, hover, focus, selected
  Product card         Default, hover, wishlist active, sold out
  Product badge        New, sale, best seller, low stock
  Price display        Regular, discounted, unavailable
  Colour swatch        Default, selected, unavailable
  Size selector        Default, selected, unavailable
  Primary button       Default, hover, focus, loading, disabled
  Secondary button     Default, hover, focus, disabled
  Search panel         Closed, open, suggestions, empty, results
  Cart drawer          Closed, open, empty, populated
  Wishlist             Empty, populated, item removed
  Testimonial          Desktop column, mobile card
  Newsletter form      Default, invalid, submitting, success, error
  Footer               Desktop columns, mobile accordion
  Toast/notification   Success, error, information

### 14.1 Consistency rules

-   Reuse the same button heights, radii, type roles and spacing tokens.
-   Keep icon sizes and stroke widths consistent.
-   Product cards must align even when product names wrap.
-   Ensure all forms share label, input, help-text and error styles.
-   Component states must be designed before development, not improvised
    later.

------------------------------------------------------------------------

## 15. Accessibility and usability guidelines

Target WCAG 2.2 AA as the accessibility baseline.

### 15.1 Visual accessibility

-   Verify text contrast rather than relying on visual judgement.
-   Do not use colour as the only indicator of selection, errors or
    stock status.
-   Support browser zoom and text resizing.
-   Keep text legible over photography with a solid surface or adequate
    overlay.
-   Avoid overly small uppercase navigation and legal text.

### 15.2 Keyboard and assistive technology

-   All links, buttons, menus, selectors and dialogs must be keyboard
    accessible.
-   Provide visible focus indicators.
-   Use semantic headings in logical order.
-   Provide meaningful accessible names for icon buttons.
-   Manage focus when opening/closing drawers and dialogs.
-   Announce cart updates and form feedback to assistive technologies.
-   Ensure menus do not trap focus incorrectly.

### 15.3 Touch and motor accessibility

-   Aim for 44 × 44 CSS px interactive targets where practical.
-   Add adequate spacing between adjacent icon controls.
-   Avoid requiring precise drag gestures for essential tasks.
-   Provide button alternatives to swipe-only carousels.

### 15.4 Shopping usability

-   Show product price clearly.
-   Explain sale pricing and shipping costs.
-   Make size/colour selection explicit.
-   Show unavailable variants clearly.
-   Make returns and delivery information discoverable.
-   Keep cart totals transparent.
-   Do not use deceptive urgency, hidden fees or preselected add-ons.

### 15.5 Motion accessibility

-   Respect `prefers-reduced-motion`.
-   Avoid flashing and rapid repeated motion.
-   Ensure all content is available when animation is disabled.
-   Avoid auto-advancing carousels unless controls and pause behaviour
    are provided.

------------------------------------------------------------------------

## 16. Frontend implementation recommendations

This section describes design-system and architecture expectations, not
code or a development prompt.

### 16.1 Design tokens first

Define central tokens for: - Brand and functional colours. - Typography
families, sizes and line heights. - Spacing. - Container widths. -
Breakpoints. - Borders and radii. - Shadows. - Motion durations and
easing.

Avoid scattered one-off values. Document any intentional exceptions.

### 16.2 Component architecture

Organise the interface into reusable units: - Global shell: announcement
bar, header, footer. - Navigation: desktop menu, mobile drawer,
search. - Content sections: hero, category rail, product collection,
campaign, reviews, newsletter. - Commerce UI: product card, gallery,
variant selector, cart, wishlist, checkout controls. - Feedback UI:
badges, toasts, empty states, loading states and errors.

### 16.3 Content and data separation

-   Product name, price, images, variants, stock and category should be
    content/data, not hardcoded into visual presentation.
-   Use consistent product image aspect ratios and image focal points.
-   Support long product names and different prices without breaking
    alignment.
-   Avoid fabricated reviews, stock counts, shipping promises or
    customer claims.

### 16.4 Performance and quality

-   Prioritise hero image loading.
-   Lazy-load below-the-fold content.
-   Prevent layout shift by defining image dimensions/aspect ratios.
-   Avoid unnecessary animation libraries or heavy effects.
-   Ensure responsive images are served at appropriate sizes.
-   Test real device performance, especially on mid-range mobile
    devices.

### 16.5 Design-to-build handoff

Before implementation begins, the design should include: - Final brand
name and logo assets. - Approved colour and typography tokens. - Desktop
and mobile page layouts. - Component states. - Image asset list and crop
guidance. - Navigation map. - Product and checkout interaction flows. -
Accessibility requirements. - A record of which values are estimates and
which are final decisions.

------------------------------------------------------------------------

## 17. Design quality checklist

### Brand and visual identity

-   [ ] The storefront has a recognisable visual identity.
-   [ ] Warm ivory, terracotta and supporting neutrals are used
    consistently.
-   [ ] Serif and sans-serif roles are clearly separated.
-   [ ] Photography has consistent lighting, crop and colour treatment.
-   [ ] The design is inspired by, but not a copy of, the reference.

### Layout and hierarchy

-   [ ] Announcement, header and hero are clearly differentiated.
-   [ ] Section spacing is consistent.
-   [ ] Product grids align and adapt to screen size.
-   [ ] Promotional sections do not compete with the primary shopping
    journey.
-   [ ] Footer content is organised and easy to scan.

### Commerce experience

-   [ ] Products are easy to discover.
-   [ ] Product name and price are visible.
-   [ ] Variants and availability are understandable.
-   [ ] Wishlist and cart controls are clear.
-   [ ] Cart and checkout totals are transparent.
-   [ ] Empty, loading, error and success states are designed.

### Responsive behaviour

-   [ ] No horizontal overflow at supported widths.
-   [ ] Mobile hero crop is intentional.
-   [ ] Product cards remain readable.
-   [ ] Mobile navigation is easy to operate.
-   [ ] Touch targets are sufficiently large.
-   [ ] Footer and forms work on small screens.

### Accessibility

-   [ ] Contrast is checked.
-   [ ] Keyboard focus is visible.
-   [ ] Icon controls have accessible names.
-   [ ] Forms have persistent labels and clear errors.
-   [ ] Reduced motion is respected.
-   [ ] Information is not conveyed by colour alone.

### Performance and assets

-   [ ] Hero image is prioritised.
-   [ ] Below-the-fold imagery is lazy-loaded.
-   [ ] Images reserve layout space.
-   [ ] Assets are licensed or owned.
-   [ ] Decorative effects do not compromise performance.

------------------------------------------------------------------------

## 18. Implementation priorities

Prioritise design decisions in this order.

### Priority 1 --- Brand foundation

-   Confirm actual brand name and product category.
-   Finalise logo/wordmark direction.
-   Approve core palette and typography.
-   Establish image art direction.
-   Confirm the tone of voice and content style.

### Priority 2 --- Core shopping experience

-   Define navigation and category structure.
-   Finalise homepage hierarchy.
-   Design product listing and product detail patterns.
-   Design variant selection, wishlist and cart interactions.
-   Define checkout information hierarchy.

### Priority 3 --- Responsive and accessibility design

-   Complete mobile and tablet layouts.
-   Confirm touch target sizes.
-   Review contrast and keyboard access.
-   Define menu, drawer, form and feedback states.
-   Check reduced-motion behaviour.

### Priority 4 --- Visual polish

-   Refine hover and transition behaviour.
-   Add editorial campaign details.
-   Tune borders, spacing and subtle depth.
-   Validate image crops and visual consistency.
-   Remove unnecessary decoration.

### Priority 5 --- Final design QA

-   Review every page at representative viewport widths.
-   Check empty, loading, error and success states.
-   Verify real product content does not break layouts.
-   Confirm visual consistency across the full shopping journey.
-   Test accessibility and performance before release.

------------------------------------------------------------------------

## Final design direction summary

Build a **warm, editorial, modern-heritage fashion storefront** with an
ivory canvas, restrained terracotta accents, elegant serif display
typography, clean sans-serif UI text, high-quality lifestyle
photography, simple product cards and a clear shopping journey.

The strongest parts of the reference to preserve are its warm palette,
typography contrast, image-led hero, category shortcuts, restrained
product grid and editorial promotional sections. Improve on the
reference by explicitly designing mobile behaviour, accessible controls,
search and cart states, product detail usability, transparent checkout
and reduced-motion support.

**Do not treat estimated values as exact source measurements.** Confirm
the brand and category, validate the palette and typography, and test
the responsive layouts before considering this design system final.
