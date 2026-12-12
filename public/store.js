(() => {
  const catalog = {
    outfits: [
      {id:"urban",name:"Urban Operator",desc:"Classic field-ready appearance.",price:0,icon:"◈",rarity:"STANDARD"},
      {id:"arctic",name:"Arctic Recon",desc:"Cool-toned winter colorway.",price:180,icon:"❄",rarity:"RARE"},
      {id:"ember",name:"Ember Unit",desc:"Warm arena colorway.",price:240,icon:"✦",rarity:"EPIC"}
    ],
    gloves: [
      {id:"grip",name:"Grip Gloves",desc:"Dark gloves with green stitching.",price:90,icon:"♧",rarity:"STANDARD"},
      {id:"frost",name:"Frost Gloves",desc:"Pale blue cosmetic style.",price:140,icon:"❄",rarity:"RARE"},
      {id:"carbon",name:"Carbon Gloves",desc:"Matte graphite finish.",price:190,icon:"▦",rarity:"EPIC"}
    ],
    badges: [
      {id:"rookie",name:"Rookie Mark",desc:"A clean starter profile emblem.",price:0,icon:"◉",rarity:"STANDARD"},
      {id:"orbit",name:"Orbit Emblem",desc:"A geometric profile badge.",price:110,icon:"◎",rarity:"RARE"},
      {id:"signal",name:"Signal Crest",desc:"Arena network insignia.",price:160,icon:"⌁",rarity:"EPIC"}
    ],
    effects: [
      {id:"mint",name:"Mint Trail",desc:"A subtle green movement accent.",price:130,icon:"✧",rarity:"RARE"},
      {id:"ice",name:"Ice Trail",desc:"A cool blue cosmetic trail.",price:170,icon:"❅",rarity:"RARE"},
      {id:"amber",name:"Amber Trail",desc:"A warm gold movement accent.",price:210,icon:"✦",rarity:"EPIC"}
    ]
  };
  let tab = "outfits", credits = 500;
  const owned = {outfits:["urban"],gloves:[],badges:["rookie"],effects:[]};
  const equipped = {outfits:"urban",gloves:"grip",badges:"rookie",effects:""};
  try {
    const saved = JSON.parse(localStorage.getItem("shadowline_cosmetics") || "null");
    if(saved && typeof saved === "object") {
      credits = Number.isFinite(saved.credits) ? saved.credits : credits;
      Object.assign(owned,saved.owned || {});
      Object.assign(equipped,saved.equipped || {});
    }
  } catch {}
  const save = () => { try { localStorage.setItem("shadowline_cosmetics",JSON.stringify({credits,owned,equipped})); } catch {} };
  const store = document.querySelector("#cosmeticStore");
  const items = document.querySelector("#storeItems");
  if(!store || !items) return;
  const updatePreview = () => {
    const outfit = equipped.outfits || "urban";
    const preview = document.querySelector("#previewOperator");
    preview.classList.remove("urban-preview","arctic-preview","ember-preview");
    preview.classList.add(outfit + "-preview");
    document.querySelector("#previewSkinName").textContent = outfit.toUpperCase() + " OPERATOR";
    const skinButton = document.querySelector('[data-skin="' + outfit + '"]');
    if(skinButton) skinButton.click();
  };
  const render = () => {
    document.querySelector("#storeCredits").textContent = credits;
    items.replaceChildren();
    catalog[tab].forEach(item => {
      const has = (owned[tab] || []).includes(item.id);
      const active = equipped[tab] === item.id;
      const card = document.createElement("article"); card.className = "store-item";
      const top = document.createElement("div"); top.className = "store-item-top";
      const icon = document.createElement("span"); icon.className = "store-item-icon"; icon.textContent = item.icon;
      const rarity = document.createElement("span"); rarity.className = "store-rarity"; rarity.textContent = item.rarity;
      top.append(icon,rarity);
      const title = document.createElement("h3"); title.textContent = item.name.toUpperCase();
      const desc = document.createElement("p"); desc.textContent = item.desc;
      const bottom = document.createElement("div"); bottom.className = "store-item-bottom";
      const price = document.createElement("span"); price.className = "store-price"; price.textContent = has ? "UNLOCKED" : item.price === 0 ? "FREE" : "✦ " + item.price;
      const button = document.createElement("button"); button.textContent = active ? "EQUIPPED" : has ? "EQUIP" : item.price === 0 ? "UNLOCK" : "BUY";
      if(has) button.classList.add("owned");
      button.addEventListener("click",() => {
        if(!has) {
          if(credits < item.price) { price.textContent = "NOT ENOUGH CREDITS"; return; }
          credits -= item.price; owned[tab] = [...(owned[tab] || []),item.id];
        }
        equipped[tab] = item.id; save(); render(); updatePreview();
      });
      bottom.append(price,button); card.append(top,title,desc,bottom); items.append(card);
    });
  };
  const open = () => { store.hidden = false; render(); updatePreview(); document.exitPointerLock?.(); };
  const close = () => { store.hidden = true; };
  document.querySelector("#cosmeticShopButton")?.addEventListener("click",open);
  document.querySelector("#closeCosmeticStore")?.addEventListener("click",close);
  document.querySelectorAll("[data-store-tab]").forEach(button => button.addEventListener("click",() => {
    tab = button.dataset.storeTab;
    document.querySelectorAll("[data-store-tab]").forEach(b => b.classList.toggle("active",b === button));
    render();
  }));
  document.addEventListener("keydown",event => { if(event.key === "Escape") close(); });
  save();
  updatePreview();
})();