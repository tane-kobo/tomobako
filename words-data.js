// scripts/antique_words.py が data/experiments/antique/words/data.js から写す（手で直さない）
// Japan Listing Decoder: dictionary of words used in Japanese flea-market and auction listings.
// The meanings are language knowledge (they do not change like prices), so there is no monthly re-check.
// Links checked 2026-12-29; proxy fee and shipping-estimate pages (fees) found 2026-12-30. Not verifiable by the automated check: Yahoo! Auctions search URL, Buyee, ZenMarket, FROM JAPAN, Neokyo.
//
// GLOSSARY fields:
//   p: regular expression source that finds the word in a listing (variants included). Longest matches win.
//   jp: the word as usually written. en: short English. m: what it really means for a buyer.
//   lvl: "warn" (read before you buy), "note" (worth knowing), "ok" (good sign). sec: section for the glossary page.
//   px: "block" = a proxy service usually cannot complete the purchase (the decoder counts these as blockers).
//   Levels are judged from the view of someone buying through a proxy service.
const GLOSSARY = [
  // --- Antique words (box, signature, repairs). Each has a source (src) checked 2026-12-30 ---
  { p: "共箱", jp: "共箱", en: "Signed box (tomobako)", m: "A wooden box made for the piece and signed by the maker: the maker's own signature, title and seal on the lid. Japanese dealers treat it as the most important kind of box, and it usually adds a lot to the price. A box alone does not prove the piece is genuine; check that the size fits and the names match.", lvl: "ok", sec: "Antiques", src: "https://iwano.biz/column/kotto/basicJpantiq-tips/20161221-new-tips.html", src_t: "いわの美術「骨董品豆知識〜箱を見る〜」" },
  { p: "合わ?せ箱|合箱", jp: "合わせ箱", en: "Replacement box (awasebako)", m: "The piece is not in its original box but in another box that fits. It protects the piece but says nothing about who made it or where it came from.", lvl: "note", sec: "Antiques", src: "https://iwano.biz/column/kotto/basicJpantiq-tips/20161221-new-tips.html", src_t: "いわの美術「骨董品豆知識〜箱を見る〜」" },
  { p: "写し", jp: "写し", en: "Copy / in the style of (utsushi)", m: "A piece made to copy an earlier work or style, e.g. a Kōrai-utsushi tea bowl copying a Korean bowl, or a piece in Ninsei's or Kenzan's manner. It is an honest, long-standing term, not a fake, but the piece is not by the maker or from the period it copies, so price it as a copy.", lvl: "warn", sec: "Antiques", src: "https://projects.mcah.columbia.edu/jaanus/node/331", src_t: "JAANUS: utsushi 写し" },
  { p: "後絵", jp: "後絵", en: "Decoration added later (atoe)", m: "Painting added after the piece was made, e.g. overglaze enamels added to an old plain or worn piece. It can make a piece look older or finer than it is. Ask which parts are original.", lvl: "warn", sec: "Antiques", src: "https://projects.mcah.columbia.edu/jaanus/node/2343", src_t: "JAANUS: atoe 後絵" },
  { p: "肉筆", jp: "肉筆", en: "Painted or written by hand (nikuhitsu)", m: "Said of a scroll or painting done by hand rather than printed. It is the seller's description, not proof: ask for a close-up taken at an angle. Ink and paint sit on the surface and cast tiny shadows; prints stay flat and may show a regular dot pattern under a loupe.", lvl: "note", sec: "Antiques", src: "https://www.hattori-do.jp/archives/8", src_t: "蔵と押入れのお宝手帖「掛軸の価値の調べ方」" },
  { p: "工芸画|工芸印刷|印刷工芸|工芸品（印刷）", jp: "工芸画・工芸印刷", en: "Printed reproduction (kōgei)", m: "On scrolls and paintings, 工芸 usually means a printed reproduction of a painting, sometimes with a hand-added seal or touches. Printed reproductions as a rule have no resale value.", lvl: "warn", sec: "Antiques", src: "https://www.hattori-do.jp/archives/8", src_t: "蔵と押入れのお宝手帖「掛軸の価値の調べ方」" },
  { p: "複製", jp: "複製", en: "Reproduction (fukusei)", m: "A reproduction of an original work, usually printed. It can be a fine object to hang, but it is not the original and is priced as a reproduction.", lvl: "warn", sec: "Antiques", src: "https://www.hattori-do.jp/archives/8", src_t: "蔵と押入れのお宝手帖「掛軸の価値の調べ方」" },
  { p: "唐物", jp: "唐物", en: "Chinese (or continental) import (karamono)", m: "Goods brought to Japan from China (and sometimes Korea or elsewhere), especially tea wares prized since medieval times. 唐 means 'continental', not the Tang dynasty. In a listing it is a claim about origin, not proof, and many modern pieces use the word.", lvl: "note", sec: "Antiques", src: "https://projects.mcah.columbia.edu/jaanus/record/karamono", src_t: "JAANUS: karamono 唐物" },
  { p: "時代箱", jp: "時代箱", en: "Period box (jidaibako)", m: "A box that has been with the piece since early on, as opposed to a replacement box fitted later. It is not the same as a signed box (共箱) made by the maker.", lvl: "note", sec: "Antiques", src: "https://www.hattori-do.jp/archives/19", src_t: "蔵と押入れのお宝手帖「茶道具一式を相続したら。抹茶碗・茶釜・棗の価値の調べ方」" },
  { p: "極め?箱|極箱", jp: "極め箱", en: "Authentication box (kiwamebako)", m: "A box inscribed not by the maker but by an heir, a tea-school head or a recognised appraiser, confirming the piece and often its history. Ranked just below a signed box.", lvl: "ok", sec: "Antiques", src: "https://iwano.biz/column/kotto/basicJpantiq-tips/20161221-new-tips.html", src_t: "いわの美術「骨董品豆知識〜箱を見る〜」" },
  { p: "書付箱?", jp: "書付箱", en: "Box inscribed by a tea master (kakitsukebako)", m: "A box inscribed by a tea-school head, a senior priest or a feudal lord naming the piece. Common for tea utensils.", lvl: "ok", sec: "Antiques", src: "https://iwano.biz/column/kotto/basicJpantiq-tips/20161221-new-tips.html", src_t: "いわの美術「骨董品豆知識〜箱を見る〜」" },
  { p: "箱書き?", jp: "箱書", en: "Box inscription (hakogaki)", m: "Writing on the lid or inside the lid naming the piece and its maker or origin. In tea ceremony, a tea master writing the name inside the lid vouches for the piece. Many inscriptions are faked, so a box inscription alone is not proof.", lvl: "note", sec: "Antiques", src: "https://www.hattori-do.jp/archives/19", src_t: "蔵と押入れのお宝手帖「茶道具一式を相続したら。抹茶碗・茶釜・棗の価値の調べ方」" },
  { p: "在銘", jp: "在銘", en: "Signed (zaimei)", m: "The maker's name is inscribed on the piece itself (on a blade, a pot or other object). The opposite is 無銘 (unsigned). A signature can be copied, so compare it with known examples.", lvl: "note", sec: "Antiques", src: "https://kotobank.jp/word/%E5%9C%A8%E9%8A%98-508548", src_t: "コトバンク「在銘」" },
  { p: "無銘", jp: "無銘", en: "Unsigned (mumei)", m: "No maker's name on the piece. Most old household pieces in Japan are unsigned; on swords, a signature may also have been lost when a blade was shortened. Unsigned is not the same as low quality, but do not expect a maker's name in the price.", lvl: "note", sec: "Antiques", src: "https://kotobank.jp/word/%E7%84%A1%E9%8A%98-642311", src_t: "コトバンク「無銘」" },
  { p: "落款", jp: "落款", en: "Signature and seal (rakkan)", m: "The artist's signature and seal added when a painting or calligraphy is finished; also used for the signature and seal on other works. Check that the seal and signature match the box.", lvl: "note", sec: "Antiques", src: "https://kotobank.jp/word/%E8%90%BD%E6%AC%BE-147329", src_t: "コトバンク「落款」" },
  { p: "窯疵|窯キズ|窯傷", jp: "窯疵", en: "Kiln flaw (kamakizu)", m: "A flaw that formed in the kiln during making or firing, not damage from use. Japanese dealers usually do not count it as damage, but it should be described.", lvl: "note", sec: "Antiques", src: "https://osaka-origen.com/2024/09/17/%E9%99%B6%E7%A3%81%E5%99%A8%EF%BD%9C%E4%BF%AE%E5%BE%A9%E3%83%BB%E7%9B%B4%E3%81%97%EF%BD%9C%E7%94%A8%E8%AA%9E%E9%9B%86/", src_t: "ORIGEN（古美術）「陶磁器｜キズ・直し｜用語集」" },
  { p: "共直し|共継ぎ", jp: "共直し", en: "Invisible repair (tomonaoshi)", m: "A repair to a crack or chip made to match the colour and texture of the original, so it is hard to see. It counts as repair history and lowers the price.", lvl: "warn", sec: "Antiques", src: "https://osaka-origen.com/2024/09/17/%E9%99%B6%E7%A3%81%E5%99%A8%EF%BD%9C%E4%BF%AE%E5%BE%A9%E3%83%BB%E7%9B%B4%E3%81%97%EF%BD%9C%E7%94%A8%E8%AA%9E%E9%9B%86/", src_t: "ORIGEN（古美術）「陶磁器｜キズ・直し｜用語集」" },
  { p: "呼び?継ぎ", jp: "呼継ぎ", en: "Patched with another shard (yobitsugi)", m: "A missing part replaced with a shard from a different piece of similar look, then joined with lacquer.", lvl: "warn", sec: "Antiques", src: "https://osaka-origen.com/2024/09/17/%E9%99%B6%E7%A3%81%E5%99%A8%EF%BD%9C%E4%BF%AE%E5%BE%A9%E3%83%BB%E7%9B%B4%E3%81%97%EF%BD%9C%E7%94%A8%E8%AA%9E%E9%9B%86/", src_t: "ORIGEN（古美術）「陶磁器｜キズ・直し｜用語集」" },
  // --- Condition grades shown by Mercari (fixed choices) ---
  { p: "新品[、・]?未使用", jp: "新品、未使用", en: "New, unused", m: "Mercari makes every seller pick one of six fixed condition choices. This is choice 1 of 6, the best. Still check the photos for the box and any seals.", lvl: "ok", sec: "Condition" },
  { p: "未使用に近い", jp: "未使用に近い", en: "Like new", m: "Choice 2 of Mercari's six condition choices. Usually opened, or used once or twice. Not the same as new.", lvl: "note", sec: "Condition" },
  { p: "目立った傷や汚れなし", jp: "目立った傷や汚れなし", en: "No noticeable scratches or stains", m: "Choice 3 of Mercari's six condition choices: a normal used item. Small marks you would not notice at a glance can still exist.", lvl: "note", sec: "Condition" },
  { p: "やや傷や汚れあり", jp: "やや傷や汚れあり", en: "Some scratches or stains", m: "Choice 4 of Mercari's six condition choices. There are marks the seller noticed; look for close-up photos of them before buying.", lvl: "warn", sec: "Condition" },
  { p: "(?<!やや)傷や汚れあり", jp: "傷や汚れあり", en: "Scratches or stains", m: "Choice 5 of Mercari's six condition choices. Visible damage. Check the photos or the description for where it is and how bad.", lvl: "warn", sec: "Condition" },
  { p: "全体的に状態が悪い", jp: "全体的に状態が悪い", en: "Poor overall condition", m: "Choice 6 of 6, the lowest of Mercari's condition choices. Expect heavy wear or damage.", lvl: "warn", sec: "Condition" },
  // --- Condition words written by sellers ---
  { p: "極美品", jp: "極美品", en: "Excellent condition (seller's word)", m: "The seller's own description. There is no common standard; trust the photos more than the word.", lvl: "note", sec: "Condition" },
  { p: "(?<!極)美品", jp: "美品", en: "Good condition (seller's word)", m: "Literally 'beautiful item'. Subjective; it does not mean unused.", lvl: "note", sec: "Condition" },
  { p: "ジャンク品?|ジャンク扱い", jp: "ジャンク", en: "Junk / for parts", m: "Sold as-is. It may not work at all, and the seller expects no complaints or returns. Only buy if you accept that.", lvl: "warn", sec: "Condition" },
  { p: "動作未確認", jp: "動作未確認", en: "Not tested", m: "The seller has not checked whether it works. In practice, treat it close to junk.", lvl: "warn", sec: "Condition" },
  { p: "通電(確認)?のみ", jp: "通電確認のみ", en: "Only checked that it powers on", m: "It turns on, but the functions were not tested.", lvl: "warn", sec: "Condition" },
  { p: "動作確認済み?|動作品", jp: "動作確認済み", en: "Tested, works", m: "The seller says they checked it works. Ask what exactly was tested if it matters.", lvl: "ok", sec: "Condition" },
  { p: "現状(品|渡し|販売)", jp: "現状品", en: "Sold as-is", m: "Sold in its current state, with no guarantee. Often used together with junk.", lvl: "warn", sec: "Condition" },
  { p: "訳あり", jp: "訳あり", en: "Has an issue (reason given)", m: "There is a reason it is cheap. Find the reason in the description before buying.", lvl: "warn", sec: "Condition" },
  { p: "難あり", jp: "難あり", en: "Has a flaw", m: "A defect is admitted. Look for what it is.", lvl: "warn", sec: "Condition" },
  { p: "使用感(あり|有り)?", jp: "使用感あり", en: "Shows signs of use", m: "Visible wear from normal use.", lvl: "note", sec: "Condition" },
  { p: "経年劣化|経年(による)?", jp: "経年劣化", en: "Age-related wear", m: "Yellowing, fading, hardening or stickiness from age, not from damage.", lvl: "note", sec: "Condition" },
  { p: "日焼け", jp: "日焼け", en: "Sun fading / yellowing", m: "Common on books, boxes and fabric.", lvl: "note", sec: "Condition" },
  { p: "黄ばみ", jp: "黄ばみ", en: "Yellowing", m: "Common on white plastic and fabric.", lvl: "note", sec: "Condition" },
  { p: "色褪せ|色あせ", jp: "色褪せ", en: "Color fading", m: "The colour has faded from light or age. Compare the photos with the colour of a new one.", lvl: "note", sec: "Condition" },
  { p: "虫食い|虫喰い", jp: "虫食い", en: "Insect damage", m: "Small holes or tracks made by insects. Common on old kimono, scrolls, books and unlacquered wood; ask for a close-up photo.", lvl: "note", sec: "Condition" },
  { p: "スレ(?!ンダー|ッド)|擦れ", jp: "スレ", en: "Scuffs / rubbing", m: "Light rubbing marks on edges, corners or surfaces, usually from handling. Common on box corners, lacquer rims and the feet of ceramics.", lvl: "note", sec: "Condition" },
  { p: "欠品(あり)?", jp: "欠品", en: "Missing parts", m: "Something that should come with it is missing. Find out what.", lvl: "warn", sec: "Condition" },
  { p: "本体のみ", jp: "本体のみ", en: "Main unit only", m: "No box, cables, manual or other accessories.", lvl: "warn", sec: "Contents" },
  { p: "箱(なし|無し)", jp: "箱なし", en: "No box", m: "Sold without the original box. Matters for collectors and resale value, and the item may be packed less securely.", lvl: "note", sec: "Contents" },
  { p: "箱(あり|有り|付き)", jp: "箱あり", en: "With box", m: "The original box is included. Check the photos for the box's condition; it is often worn even when the item is fine.", lvl: "ok", sec: "Contents" },
  { p: "付属品(完備|全て|すべて)", jp: "付属品完備", en: "All accessories included", m: "Everything that originally came with it is included. Compare with the maker's list of contents if completeness matters to you.", lvl: "ok", sec: "Contents" },
  { p: "説明書(なし|無し)", jp: "説明書なし", en: "No manual", m: "The paper manual is missing. Manuals are often available on the maker's website, usually in Japanese.", lvl: "note", sec: "Contents" },
  { p: "未開封", jp: "未開封", en: "Unopened / sealed", m: "Never opened. For boxed pieces such as sake sets or tin toys, check the photos show the box still sealed or wrapped.", lvl: "ok", sec: "Contents" },
  { p: "開封済み?", jp: "開封済み", en: "Opened", m: "The package has been opened, even if the item is unused. For sealed collectibles this lowers the value.", lvl: "note", sec: "Contents" },
  { p: "シュリンク(付き|あり|有り)", jp: "シュリンク付き", en: "Shrink-wrapped", m: "Factory shrink wrap still on.", lvl: "ok", sec: "Contents" },
  { p: "しつけ(糸)?付き", jp: "しつけ付き", en: "Basting threads still in", m: "A kimono that still has its tacking threads, which usually means it has never been worn.", lvl: "note", sec: "Contents" },
  { p: "数回(使用|着用)", jp: "数回使用", en: "Used a few times", m: "Used only a few times. Still a used item; check the photos for marks.", lvl: "note", sec: "Contents" },
  { p: "自宅保管", jp: "自宅保管", en: "Stored at home", m: "Kept at home, not in controlled storage. Small marks or smells are possible.", lvl: "note", sec: "Contents" },
  { p: "素人保管", jp: "素人保管", en: "Stored by an amateur", m: "The seller warns that storage was not careful. Do not expect mint condition.", lvl: "warn", sec: "Contents" },
  { p: "喫煙者", jp: "喫煙者", en: "Smoker", m: "Usually '喫煙者なし' (no smokers at home). If the listing does not say, smell is possible.", lvl: "note", sec: "Contents" },
  { p: "(?<!カー)ペット(?!ボトル)", jp: "ペット", en: "Pets", m: "Usually 'ペットなし' (no pets at home).", lvl: "note", sec: "Contents" },
  { p: "正規品|本物", jp: "正規品", en: "Genuine (seller's claim)", m: "A claim by the seller. Look for receipts, serial numbers or the shop where it was bought.", lvl: "note", sec: "Contents" },
  { p: "鑑定(済み|品)", jp: "鑑定済み", en: "Authenticated / graded", m: "Check who authenticated it and whether a certificate or box inscription is shown. A seller's own word is not an appraisal.", lvl: "note", sec: "Contents" },
  { p: "国内正規品", jp: "国内正規品", en: "Official Japan-market product", m: "Bought through the official channel in Japan.", lvl: "ok", sec: "Contents" },
  { p: "並行輸入品?", jp: "並行輸入品", en: "Parallel import", m: "Imported outside the official channel. Warranty and packaging may differ.", lvl: "note", sec: "Contents" },
  // --- Listing rules and status ---
  { p: "[^\\s、。【】]{1,12}様専用|【専用】|専用(出品|ページ)", jp: "〇〇様専用", en: "Reserved for a specific buyer", m: "The item is held for one person. Do not buy it; it will be canceled. (Note: 専用 after a product name, like 茶道具専用, just means \"made for\".)", lvl: "warn", px: "block", sec: "Listing rules" },
  { p: "即購入(禁止|NG|不可|ご遠慮)", jp: "即購入禁止", en: "Do not buy without commenting first", m: "The seller wants a comment before you buy. Buying straight away can get the order canceled. Through a proxy, this is hard to do.", lvl: "warn", px: "block", sec: "Listing rules" },
  { p: "即購入(可|OK|歓迎|大歓迎)", jp: "即購入可", en: "You can buy straight away", m: "No need to comment first. Good for buying through a proxy.", lvl: "ok", sec: "Listing rules" },
  { p: "プロフ(ィール)?(必読|をお読み)", jp: "プロフ必読", en: "Read the seller's profile first", m: "The seller has rules in their profile (for example, comment first, no overseas buyers). Read it before buying.", lvl: "warn", sec: "Listing rules" },
  { p: "コメント(必須|下さい|ください)", jp: "コメント必須", en: "Comment required before buying", m: "The seller wants a comment before anyone buys. A proxy service usually cannot comment for you, so the order may be canceled.", lvl: "warn", px: "block", sec: "Listing rules" },
  { p: "値下げ(交渉)?(不可|お断り|NG)", jp: "値下げ不可", en: "No price negotiation", m: "The price is fixed and the seller will not accept offers. Through a proxy you usually cannot negotiate anyway, so this changes little for you.", lvl: "note", sec: "Listing rules" },
  { p: "(お)?値下げ(交渉)?(可|OK|歓迎)", jp: "値下げ可", en: "Price negotiable", m: "The seller accepts price offers in the comments. A proxy usually cannot send offers for you, so expect to pay the listed price.", lvl: "note", sec: "Listing rules" },
  { p: "早い者勝ち", jp: "早い者勝ち", en: "First come, first served", m: "Whoever buys first gets it; the seller will not hold it for anyone. With a proxy, the time it takes to place the order matters.", lvl: "note", sec: "Listing rules" },
  { p: "ノークレーム[・\\s]?ノーリターン|NCNR", jp: "ノークレーム・ノーリターン", en: "No claims, no returns", m: "The seller will not accept complaints or returns. Common with junk items.", lvl: "warn", sec: "Listing rules" },
  { p: "返品(不可|できません|お断り)", jp: "返品不可", en: "No returns", m: "The seller will not take the item back. Read the condition and photos carefully, because a proxy cannot return it either.", lvl: "warn", sec: "Listing rules" },
  { p: "神経質な方は(ご遠慮|購入を?お控え)", jp: "神経質な方はご遠慮ください", en: "Not for picky buyers", m: "Expect small flaws the seller considers acceptable.", lvl: "warn", sec: "Listing rules" },
  { p: "写真が全て", jp: "写真が全てです", en: "The photos show everything", m: "What you see is what you get. The seller will not answer for things not in the photos.", lvl: "warn", sec: "Listing rules" },
  { p: "素人採寸", jp: "素人採寸", en: "Measured by an amateur", m: "Measurements are approximate.", lvl: "note", sec: "Listing rules" },
  { p: "まとめ売り", jp: "まとめ売り", en: "Sold as a bundle", m: "Several items sold together.", lvl: "note", sec: "Listing rules" },
  { p: "バラ売り(不可|はしません|NG)", jp: "バラ売り不可", en: "Not sold separately", m: "The items are only sold together as one set. You cannot ask for just one piece.", lvl: "note", sec: "Listing rules" },
  { p: "バラ売り(可|OK)?", jp: "バラ売り", en: "Sold individually", m: "The items can be bought one by one. Check the description for which pieces are still available.", lvl: "note", sec: "Listing rules" },
  { p: "同梱(可能?|OK|不可|NG|できません)?", jp: "同梱", en: "Combined shipping", m: "Packing several items in one parcel. In a listing, the seller says whether they will send several of their items together (同梱可) or not (同梱不可), sometimes with one shipping charge. Through a proxy, each purchase is a separate order, so ask your proxy before counting on it. Combining parcels from different sellers before international shipping is a separate service your proxy offers.", lvl: "note", sec: "Listing rules" },
  { p: "引退品", jp: "引退品", en: "From a collector who is quitting", m: "Often a whole collection sold at once.", lvl: "note", sec: "Listing rules" },
  { p: "廃(盤|番)", jp: "廃盤", en: "Discontinued", m: "No longer made or sold by the maker. Prices can be higher than the original retail price.", lvl: "note", sec: "Item types" },
  { p: "(?<!非)限定(品|版|色|モデル)?", jp: "限定", en: "Limited edition", m: "Made in limited numbers or sold for a limited time. Check which edition it is; there are often several limited versions.", lvl: "note", sec: "Item types" },
  { p: "日本限定", jp: "日本限定", en: "Japan exclusive", m: "Released only in Japan. Often the reason overseas buyers look for it; check that the version shown matches the one you want.", lvl: "note", sec: "Item types" },
  { p: "非売品", jp: "非売品", en: "Not for sale (promotional item)", m: "Given away at events or campaigns, not sold in shops.", lvl: "note", sec: "Item types" },
  { p: "当選品", jp: "当選品", en: "Prize from a lottery or campaign", m: "Won in a lottery or campaign, not bought in a shop. Usually not available in stores.", lvl: "note", sec: "Item types" },
  { p: "再販", jp: "再販", en: "Re-release", m: "Not the original release.", lvl: "note", sec: "Item types" },
  { p: "初版", jp: "初版", en: "First printing / first edition", m: "From the first printing (books, prints) or the first release. Collectors pay more for it; check the colophon (奥付) photo for the printing number.", lvl: "note", sec: "Item types" },
  // --- Shipping ---
  { p: "送料込み?", jp: "送料込み", en: "Shipping included", m: "Domestic shipping inside Japan is included in the price. International shipping is not.", lvl: "ok", sec: "Shipping" },
  { p: "着払い", jp: "着払い", en: "Buyer pays shipping on arrival", m: "Domestic shipping is paid when it arrives. With a proxy, the proxy pays it and charges you.", lvl: "warn", sec: "Shipping" },
  { p: "匿名配送", jp: "匿名配送", en: "Anonymous shipping", m: "Names and addresses are hidden from both sides. Normal on Mercari, and tracked.", lvl: "ok", sec: "Shipping" },
  { p: "らくらくメルカリ便|ゆうゆうメルカリ便", jp: "らくらくメルカリ便", en: "Mercari's tracked shipping", m: "Mercari's own shipping with tracking.", lvl: "ok", sec: "Shipping" },
  { p: "普通郵便|定形外(郵便)?", jp: "定形外郵便", en: "Regular mail without tracking", m: "No tracking and no compensation if lost.", lvl: "warn", sec: "Shipping" },
  { p: "追跡(なし|無し)", jp: "追跡なし", en: "No tracking", m: "The parcel has no tracking number. If it is lost on the way to your proxy, there is little anyone can do.", lvl: "warn", sec: "Shipping" },
  { p: "簡易(梱包|包装)", jp: "簡易梱包", en: "Minimal packing", m: "Risky for fragile items.", lvl: "warn", sec: "Shipping" },
  // --- Auctions (Yahoo! Auctions) ---
  { p: "即決(価格)?", jp: "即決", en: "Buy-it-now price", m: "On Yahoo! Auctions, the price at which you can win immediately without waiting for the auction to end.", lvl: "note", sec: "Auctions" },
  { p: "自動延長", jp: "自動延長", en: "Auction end time extends with late bids", m: "On Yahoo! Auctions, a bid near the end extends the end time, so last-second bids do not end the auction.", lvl: "note", sec: "Auctions" },
  { p: "新規(の方|様)?(お断り|入札不可|は?削除)", jp: "新規お断り", en: "No bidders with new accounts", m: "The seller may cancel bids from accounts with little or no feedback. Proxy services bid from their own established accounts, so this rarely affects you, but the seller decides.", lvl: "note", sec: "Auctions" },
  { p: "評価(の)?(悪い|低い)方", jp: "評価の悪い方お断り", en: "No bidders with bad feedback", m: "The seller may cancel bids from accounts with negative feedback. Proxy accounts are normally fine, but the seller decides.", lvl: "note", sec: "Auctions" },
  { p: "1円(スタート|開始)", jp: "1円スタート", en: "Starts at 1 yen", m: "The final price is set by bidding.", lvl: "note", sec: "Auctions" },
  // --- Kimono sizes ---
  { p: "身丈", jp: "身丈", en: "Kimono length", m: "Kimono length from the top of the shoulder to the hem; much longer than the wearer's height to the hem, because the extra is folded at the waist.", lvl: "note", sec: "Kimono sizes" },
  { p: "裄丈?", jp: "裄", en: "Yuki (centre back to sleeve end)", m: "From the centre back seam over the shoulder to the end of the sleeve. The main size for fitting a kimono.", lvl: "note", sec: "Kimono sizes" },
  { p: "前幅|後幅", jp: "前幅・後幅", en: "Front / back panel width", m: "Width of the front and back body panels at the hem; together they say how wide the kimono wraps.", lvl: "note", sec: "Kimono sizes" },
  { p: "袖丈", jp: "袖丈", en: "Sleeve length", m: "On a kimono, the height of the hanging sleeve from top to bottom (long on furisode, short on everyday kimono).", lvl: "note", sec: "Kimono sizes" }
];

// Words to add to a Japanese search. en: what you want. jp: what to type.
const QUALIFIERS = [
  { en: "Unopened / sealed", jp: "未開封" }, { en: "New", jp: "新品" }, { en: "Unused", jp: "未使用" },
  { en: "With box", jp: "箱あり" }, { en: "All accessories", jp: "付属品完備" }, { en: "Tested, works", jp: "動作確認済み" },
  { en: "Japan exclusive", jp: "日本限定" }, { en: "Limited edition", jp: "限定" }, { en: "Discontinued", jp: "廃盤" },
  { en: "First edition", jp: "初版" }, { en: "Not for sale (promo)", jp: "非売品" }, { en: "Bundle / lot", jp: "まとめ売り" },
  { en: "For parts / junk", jp: "ジャンク" }, { en: "Vintage (Showa era)", jp: "昭和レトロ" }, { en: "Signed", jp: "サイン入り" }
];

// Category word lists: generated into words-cats.js by scripts/antique_words.py from data/experiments/antique/words/categories.json.

// Where to search (Japanese keyword in {q}). Buying itself is done through a proxy service.
const SEARCH = [
  { id: "mercari", name: "Mercari Japan", url: "https://jp.mercari.com/search?keyword={q}" },
  { id: "yahooauc", name: "Yahoo! Auctions Japan", url: "https://auctions.yahoo.co.jp/search/search?p={q}" },
  { id: "rakuma", name: "Rakuma", url: "https://fril.jp/s?query={q}" }
];
// Sold (completed) listings, to check what an item really sells for.
const SOLD = [
  { id: "mercari-sold", name: "Mercari Japan: sold items", url: "https://jp.mercari.com/search?keyword={q}&status=sold_out" },
  { id: "yahooauc-sold", name: "Yahoo! Auctions: past results", url: "https://auctions.yahoo.co.jp/closedsearch/closedsearch?p={q}" }
];
const PROXIES = [   // 名前の順（2027-01-01：紹介料があっても順番を変えない）
  { id: "buyee", name: "Buyee", url: "https://buyee.jp/", fees: "https://buyee.jp/helpcenter/guide/fees?lang=en" },
  { id: "fromjapan", name: "FROM JAPAN", url: "https://www.fromjapan.co.jp/", fees: "https://fromjapan.freshdesk.com/en/support/solutions/articles/154000249088-getting-started-with-from-japan-first-time-user-guide-" },
  { id: "neokyo", name: "Neokyo", url: "https://neokyo.com/", fees: "https://neokyo.com/en/shipping-rates-estimate" },
  { id: "remambo", name: "Remambo", url: "https://remambo.jp/", fees: "https://www.remambo.jp/help/calc.html" },
  { id: "zenmarket", name: "ZenMarket", url: "https://zenmarket.jp/", fees: "https://zenmarket.jp/en/static/frequently-asked-questions" }
];
// Proxy services' own search pages for a Japanese keyword ({q}). Only URL patterns confirmed in search-engine results (checked 2026-12-30):
// buyee.jp/mercari/search?keyword=, buyee.jp/item/search/query/<keyword> (Yahoo! Auctions), zenmarket.jp/en/yahoo.aspx?q=
const PROXY_SEARCH = [
  { id: "buyee-mercari", name: "Mercari via Buyee", url: "https://buyee.jp/mercari/search?keyword={q}" },
  { id: "buyee-yahoo", name: "Yahoo! Auctions via Buyee", url: "https://buyee.jp/item/search/query/{q}" },
  { id: "zenmarket-yahoo", name: "Yahoo! Auctions via ZenMarket", url: "https://zenmarket.jp/en/yahoo.aspx?q={q}" }
];
// Affiliate IDs (empty = plain links). When set, links are marked "Ad".
const AFFILIATE = {};

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function outLinks(q) {
  const e = encodeURIComponent(q);
  return `<p class="grp">Search Japanese sites</p><div class="chips">` +
    SEARCH.map(s => `<a class="chip" href="${esc(s.url.replace("{q}", e))}" target="_blank" rel="nofollow noopener" data-goatcounter-click="/antique/out/${esc(s.id)}">${esc(s.name)}</a>`).join("") +
    `</div><p class="grp">Buy through a proxy service (paste the Japanese keyword in its search)</p><div class="chips">` +
    PROXIES.map(s => `<a class="chip" href="${esc(s.url)}" target="_blank" rel="nofollow noopener" data-goatcounter-click="/antique/out/${esc(s.id)}">${esc(s.name)}</a>`).join("") + `</div>`;
}
function copyText(text, btn) {
  navigator.clipboard?.writeText(text).then(() => { const t = btn.textContent; btn.textContent = "Copied"; setTimeout(() => btn.textContent = t, 1500); }, () => {});
}
