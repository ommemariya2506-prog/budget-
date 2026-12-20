const CATS=[["Transportation","🚗"],["Food","🍽️"],["Stationery","📚"],["Housing","🏠"],["Groceries","🛒"],["Utilities","💡"],["Shopping","🛍️"],["Clothes","👕"],["Going Out","☕"],["Entertainment","🎬"],["Subscription","📅"],["Extras","✨"]];
const CURRENCY_CODES=["INR","USD","EUR","GBP"];
const $=id=>document.getElementById(id);
let selected="Transportation",digits="",selectedDate=localDateKey(new Date()),viewedMonth=new Date();
let expenses=readStoredArray("driftExpenses"),customCategories=readStoredCustomCategories(),customCategoryIcons=readStoredCustomCategoryIcons(),monthlyBudget=readStoredBudget();
let settings=readStoredSettings();

function readStoredArray(key){
  try{
    const value=JSON.parse(localStorage.getItem(key)||"[]");
    if(Array.isArray(value))return value;
    console.error(`Ignoring invalid ${key} data: expected an array.`);
  }catch(error){console.error(`Unable to read ${key} from local storage.`,error);}
  return [];
}
function readStoredCustomCategories(){
  const saved=readStoredArray("driftCustomCategories"),names=[];
  saved.forEach(name=>{
    if(typeof name!=="string"||!name.trim()||name.trim().length>24)return;
    const normalized=name.trim().toLocaleLowerCase();
    if(CATS.some(category=>category[0].toLocaleLowerCase()===normalized)||names.some(category=>category.toLocaleLowerCase()===normalized))return;
    names.push(name.trim());
  });
  return names;
}
function readStoredCustomCategoryIcons(){
  try{
    const saved=JSON.parse(localStorage.getItem("driftCustomCategoryIcons")||"{}"),icons={};
    if(!saved||typeof saved!=="object"||Array.isArray(saved))return icons;
    Object.entries(saved).forEach(([name,icon])=>{if(customCategories.includes(name)&&typeof icon==="string"&&icon.trim()&&icon.length<=8)icons[name]=icon;});
    return icons;
  }catch(error){console.error("Unable to read custom category symbols.",error);return {};}
}
function categoryIcon(name){return (CATS.find(category=>category[0]===name)||[name,customCategoryIcons[name]||"🏷️"])[1];}
function allCategories(){return [...CATS,...customCategories.map(name=>[name,categoryIcon(name)])];}
function readStoredSettings(){
  try{
    const value=JSON.parse(localStorage.getItem("driftSettings")||"{}");
    if(value&&CURRENCY_CODES.includes(value.currency))return {currency:value.currency};
    if(value&&value.currency)console.error("Ignoring unsupported saved currency.");
  }catch(error){console.error("Unable to read saved settings.",error);}
  return {currency:"INR"};
}
function readStoredBudget(){
  const saved=localStorage.getItem("driftMonthlyBudget");
  if(saved!==null){
    const value=Number(saved);
    if(Number.isFinite(value)&&value>0)return value;
    console.error("Ignoring invalid saved monthly budget.");
  }
  const legacy=readStoredArray("driftBudgets");
  const migrated=legacy.reduce((sum,budget)=>sum+(Number.isFinite(budget.limit)&&budget.limit>0?budget.limit:0),0);
  if(migrated>0){
    localStorage.setItem("driftMonthlyBudget",String(migrated));
    localStorage.removeItem("driftBudgets");
    console.info("Combined previous category limits into one monthly budget.");
    return migrated;
  }
  return null;
}
function localDateKey(date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;}
function isValidDateKey(value){if(typeof value!=="string"||! /^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(`${value}T12:00:00`);return !Number.isNaN(date.getTime())&&localDateKey(date)===value;}
function fmt(n){return new Intl.NumberFormat("en-IN",{style:"currency",currency:settings.currency,maximumFractionDigits:2}).format(Number(n)||0);}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function monthKey(date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}`;}
function monthItems(date=viewedMonth){const key=monthKey(date);return expenses.filter(x=>typeof x.date==="string"&&x.date.slice(0,7)===key);}
function monthTotal(date=viewedMonth){return monthItems(date).reduce((sum,item)=>sum+item.amount,0);}
function monthName(date){return date.getFullYear()===new Date().getFullYear()&&date.getMonth()===new Date().getMonth()?"This month":date.toLocaleDateString("en-IN",{month:"long",year:"numeric"});}

function drawChart(){
  const date=new Date(viewedMonth.getFullYear(),viewedMonth.getMonth(),1);
  const daysInMonth=new Date(date.getFullYear(),date.getMonth()+1,0).getDate();
  const values=Array.from({length:daysInMonth},(_,i)=>monthItems().filter(x=>Number(x.date.slice(8,10))===i+1).reduce((sum,x)=>sum+x.amount,0));
  const max=Math.max(...values,1);
  $("chart").innerHTML=values.map(value=>`<div class="bar" title="${fmt(value)}" style="height:${Math.max(2,value/max*100)}%"></div>`).join("");
  $("chartMax").textContent=fmt(max);
  $("chartScaleZero").textContent=fmt(0);
  $("chartDays").innerHTML=[1,Math.ceil(daysInMonth/4),Math.ceil(daysInMonth/2),Math.ceil(daysInMonth*3/4),daysInMonth].map(day=>`<span>${day}</span>`).join("");
}
function renderActivity(){
  const sorted=[...expenses].sort((a,b)=>(b.created||0)-(a.created||0));
  if(!sorted.length){$("transactions").innerHTML='<div class="empty-panel"><div>🧾</div><strong>No expenses added</strong><p>Tap + to record your first expense.</p></div>';return;}
  const groups={};
  sorted.forEach(item=>(groups[item.date]||(groups[item.date]=[])).push(item));
  $("transactions").innerHTML=Object.entries(groups).map(([date,items])=>{
    const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
    const label=date===localDateKey(new Date())?"Today":date===localDateKey(yesterday)?"Yesterday":new Date(`${date}T12:00:00`).toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"short",year:"numeric"});
    return `<div class="day-group"><div class="day-heading"><span>${label}</span><span>${fmt(items.reduce((sum,item)=>sum+item.amount,0))}</span></div>${items.map(item=>`<div class="transaction"><div class="transaction-icon">${esc((allCategories().find(cat=>cat[0]===item.category)||["","🏷️"])[1])}</div><div class="transaction-copy"><strong>${esc(item.name||item.category)}</strong><small>${esc(item.category)}</small></div><span class="transaction-amount">${fmt(item.amount)}</span><button class="delete-expense" data-delete-expense="${esc(item.id)}" aria-label="Delete ${esc(item.name||item.category)}">×</button></div>`).join("")}</div>`;
  }).join("");
}
function categoryRows(target){
  const items=monthItems(),total=items.reduce((sum,item)=>sum+item.amount,0);
  const categories=allCategories();
  items.forEach(item=>{if(typeof item.category==="string"&&!categories.some(category=>category[0]===item.category))categories.push([item.category,"🏷️"]);});
  const breakdown=categories.map(([name,icon])=>{
    const value=items.filter(item=>item.category===name).reduce((sum,item)=>sum+item.amount,0);
    return {name,icon,value};
  }).filter(category=>category.value>0).sort((a,b)=>b.value-a.value);
  if(target==="categorySummary"){
    const palette=["#9bd1df","#dceef3","#7fabb8","#f1b690","#b6a4d9","#91c7a3","#e08d84","#8fa1c7","#c2a66f","#79b7a8","#a9bfc7","#d4c887"];
    let start=0;
    const segments=breakdown.map((category,index)=>{
      const share=total?category.value/total*100:0;
      const end=start+share;
      const segment=`${palette[index%palette.length]} ${start}% ${end}%`;
      start=end;
      return segment;
    });
    $("summaryDonut").style.background=total&&segments.length?`conic-gradient(${segments.join(",")})`:"conic-gradient(#354148 0 100%)";
    $("summaryDonutTotal").textContent=fmt(total);
    $("summaryDonutLegend").innerHTML=breakdown.slice(0,5).map((category,index)=>{
      const share=total?Math.round(category.value/total*100):0;
      return `<span><i style="background:${palette[index%palette.length]}"></i>${esc(category.icon)} ${esc(category.name)} · ${share}%</span>`;
    }).join("")||'<span>No spending yet</span>';
  }
  const rows=categories.map(([name,icon])=>{
    const value=items.filter(item=>item.category===name).reduce((sum,item)=>sum+item.amount,0);
    if(!value)return "";
    const share=total?Math.round(value/total*100):0;
    return `<div class="summary-row"><span class="icon">${esc(icon)}</span><span class="name">${esc(name)}<small class="category-share">${share}% of spending</small></span><strong>${fmt(value)}</strong></div>`;
  }).join("");
  $(target).innerHTML=rows||'<div class="empty-panel"><strong>No category spending yet</strong><p>Add an expense to see your breakdown.</p></div>';
}
function renderMonthlyAnalytics(){
  const currentTotal=monthTotal(),previous=new Date(viewedMonth.getFullYear(),viewedMonth.getMonth()-1,1),previousTotal=monthTotal(previous);
  $("analyticsHeading").textContent=`SPENDING · ${monthName(viewedMonth).toUpperCase()}`;
  $("analyticsTotal").textContent=fmt(currentTotal);
  $("analyticsInsight").textContent=previousTotal?`${currentTotal>previousTotal?"Up":currentTotal<previousTotal?"Down":"Unchanged"} ${previousTotal?`${Math.abs((currentTotal-previousTotal)/previousTotal*100).toFixed(1)}%`:""} compared with ${previous.toLocaleDateString("en-IN",{month:"long"})}.`: "Add expenses to compare your monthly spending.";
  const dayCount=viewedMonth.getFullYear()===new Date().getFullYear()&&viewedMonth.getMonth()===new Date().getMonth()?new Date().getDate():new Date(viewedMonth.getFullYear(),viewedMonth.getMonth()+1,0).getDate();
  $("dailyAverage").textContent=fmt(dayCount?currentTotal/dayCount:0);
  $("monthChange").textContent=previousTotal?`${currentTotal>previousTotal?"+":""}${((currentTotal-previousTotal)/previousTotal*100).toFixed(1)}%`:currentTotal?"New":"—";
  const bars=Array.from({length:6},(_,index)=>new Date(viewedMonth.getFullYear(),viewedMonth.getMonth()-5+index,1));
  const values=bars.map(date=>monthTotal(date)),max=Math.max(...values,1);
  $("monthlyChart").innerHTML=bars.map((date,index)=>`<div class="monthly-bar-wrap"><span class="monthly-value">${values[index]?esc(fmt(values[index])):""}</span><div class="monthly-bar ${index===5?"current":""}" title="${date.toLocaleDateString("en-IN",{month:"long",year:"numeric"})}: ${fmt(values[index])}" style="height:${Math.max(values[index]?5:2,values[index]/max*100)}%"></div><small>${date.toLocaleDateString("en-IN",{month:"short"})}</small></div>`).join("");
}
function renderBudgets(){
  const totalSpent=monthTotal(),totalLimit=monthlyBudget||0;
  const percent=totalLimit?Math.round(totalSpent/totalLimit*100):0;
  const ringPercent=Math.min(100,percent);
  $("budgetEmpty").hidden=!!monthlyBudget;
  $("budgetOverview").hidden=!monthlyBudget;
  $("budgetPercent").textContent=`${percent}%`;
  $("budgetDonut").style.background=`conic-gradient(#9bd1df 0% ${ringPercent}%,#354148 ${ringPercent}% 100%)`;
  $("budgetTotals").textContent=`${fmt(totalSpent)} / ${fmt(totalLimit)}`;
  $("budgetRemaining").textContent=totalSpent>totalLimit?`Over budget by ${fmt(totalSpent-totalLimit)}`:`${fmt(totalLimit-totalSpent)} remaining this month`;
  $("budgets").innerHTML=monthlyBudget?`<div class="summary-row budget-row"><div class="budget-row-top"><span>Monthly spending limit</span><strong>${fmt(totalSpent)} / ${fmt(totalLimit)}</strong></div><div class="budget-track"><div class="budget-progress ${totalSpent>totalLimit?"over-limit":""}" style="width:${ringPercent}%"></div></div></div>`:"";
}
function renderAll(){
  const total=monthTotal();
  $("monthTotal").textContent=fmt(total);
  $("monthLabel").textContent=monthName(viewedMonth);
  $("summaryMonth").textContent=monthName(viewedMonth);
  $("analyticsMonth").textContent=monthName(viewedMonth);
  $("budgetMonth").textContent=monthName(viewedMonth);
  $("summaryTotal").textContent=fmt(total);
  document.querySelectorAll("[data-month-shift='1']").forEach(button=>button.disabled=monthKey(viewedMonth)>=monthKey(new Date()));
  drawChart();renderActivity();categoryRows("categorySummary");categoryRows("analyticsCategories");renderMonthlyAnalytics();renderBudgets();
}
function showScreen(id){
  document.querySelectorAll(".screen").forEach(screen=>screen.classList.toggle("active",screen.id===id));
  document.querySelectorAll(".nav-link").forEach(button=>button.classList.toggle("active",button.dataset.screen===id));
  $("openAdd").style.display=id==="accountsScreen"?"none":"grid";
}
function openAdd(){
  digits="";selectedDate=localDateKey(new Date());$("amount").value="";$("expenseName").value="";
  $("dateInput").value=selectedDate;$("message").textContent="";$("customCategoryEntry").hidden=true;$("addModal").classList.add("show");
}
function renderPicker(){
  $("categoryPicker").innerHTML=allCategories().map(([name,icon])=>customCategories.includes(name)?`<span class="custom-category-choice"><button class="category-choice ${selected===name?"selected":""}" data-cat="${esc(name)}">${esc(icon)} ${esc(name)}</button><button class="remove-category" data-remove-category="${esc(name)}" aria-label="Remove ${esc(name)} category">×</button></span>`:`<button class="category-choice ${selected===name?"selected":""}" data-cat="${esc(name)}">${esc(icon)} ${esc(name)}</button>`).join("")+'<button class="category-choice add-category" data-add-category="true">＋ Custom</button>';
}
function closeModal(id){$(id).classList.remove("show");}

document.querySelectorAll(".nav-link").forEach(button=>button.addEventListener("click",()=>showScreen(button.dataset.screen)));
document.querySelectorAll("[data-month-shift]").forEach(button=>button.addEventListener("click",()=>{
  viewedMonth=new Date(viewedMonth.getFullYear(),viewedMonth.getMonth()+Number(button.dataset.monthShift),1);renderAll();
}));
$("openAdd").addEventListener("click",openAdd);
$("closeAdd").addEventListener("click",()=>closeModal("addModal"));
$("addModal").addEventListener("click",event=>{if(event.target===$("addModal"))closeModal("addModal");});
$("categoryPicker").addEventListener("click",event=>{
  const remove=event.target.closest("[data-remove-category]");
  if(remove){
    const name=remove.dataset.removeCategory;
    if(!confirm(`Remove "${name}" from expense options? Existing expenses will keep this category.`))return;
    customCategories=customCategories.filter(category=>category!==name);delete customCategoryIcons[name];
    localStorage.setItem("driftCustomCategories",JSON.stringify(customCategories));localStorage.setItem("driftCustomCategoryIcons",JSON.stringify(customCategoryIcons));
    if(selected===name)selected=CATS[0][0];
    renderPicker();categoryRows("categorySummary");categoryRows("analyticsCategories");return;
  }
  if(event.target.closest("[data-add-category]")){
    $("customCategoryName").value="";$("customCategoryIcon").value="";$("message").textContent="";$("customCategoryEntry").hidden=false;$("customCategoryName").focus();return;
  }
  const button=event.target.closest("[data-cat]");if(!button)return;selected=button.dataset.cat;renderPicker();
});
$("saveCustomCategory").addEventListener("click",()=>{
  const name=$("customCategoryName").value.trim();
  if(!name){$("message").textContent="Enter a category name.";return;}
  if(allCategories().some(category=>category[0].toLocaleLowerCase()===name.toLocaleLowerCase())){$("message").textContent="This category already exists.";return;}
  if(name.length>24){$("message").textContent="Category names can be up to 24 characters.";return;}
  const icon=$("customCategoryIcon").value.trim()||"🏷️";
  if(icon.length>8){$("message").textContent="Use a symbol up to 8 characters.";return;}
  customCategories.push(name);customCategoryIcons[name]=icon;
  localStorage.setItem("driftCustomCategories",JSON.stringify(customCategories));localStorage.setItem("driftCustomCategoryIcons",JSON.stringify(customCategoryIcons));selected=name;
  $("customCategoryEntry").hidden=true;$("message").textContent="";renderPicker();
});
$("customCategoryName").addEventListener("keydown",event=>{if(event.key==="Enter")$("saveCustomCategory").click();});
$("cancelCustomCategory").addEventListener("click",()=>{$("customCategoryEntry").hidden=true;$("message").textContent="";});
$("numberPad").addEventListener("click",event=>{
  const key=event.target.dataset.num;if(!key)return;
  if(key==="."&&digits.includes("."))return;
  if(digits.length>=10)return;
  digits=key==="."?(digits||"0")+".":digits+key;$("amount").value=digits;
});
$("backspace").addEventListener("click",()=>{digits=digits.slice(0,-1);$("amount").value=digits;});
$("dateInput").addEventListener("change",()=>{
  const entered=$("dateInput").value,parsed=new Date(`${entered}T12:00:00`);
  if(!entered||Number.isNaN(parsed.getTime())||localDateKey(parsed)!==entered){$("message").textContent="Choose a valid expense date";return;}
  selectedDate=entered;$("message").textContent="";
});
$("saveExpense").addEventListener("click",()=>{
  const amount=Number(digits);
  if(!digits||!Number.isFinite(amount)||amount<=0){$("message").textContent="Enter an amount first";return;}
  expenses.push({id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,amount,category:selected,name:$("expenseName").value.trim(),date:selectedDate,created:Date.now()});
  localStorage.setItem("driftExpenses",JSON.stringify(expenses));closeModal("addModal");viewedMonth=new Date(`${selectedDate.slice(0,7)}-01T12:00:00`);renderAll();showScreen("activityScreen");
});
$("transactions").addEventListener("click",event=>{
  const button=event.target.closest("[data-delete-expense]");if(!button)return;
  if(!confirm("Delete this expense? This cannot be undone."))return;
  expenses=expenses.filter(item=>item.id!==button.dataset.deleteExpense);localStorage.setItem("driftExpenses",JSON.stringify(expenses));renderAll();
});
$("createBudget").addEventListener("click",()=>{
  $("budgetModalTitle").textContent=monthlyBudget?"Update monthly budget":"Set monthly budget";
  $("budgetAmount").value=monthlyBudget||"";
  $("budgetModal").classList.add("show");
});
$("closeBudget").addEventListener("click",()=>closeModal("budgetModal"));
$("budgetModal").addEventListener("click",event=>{if(event.target===$("budgetModal"))closeModal("budgetModal");});
$("saveBudget").addEventListener("click",()=>{
  const limit=Number($("budgetAmount").value);
  if(!Number.isFinite(limit)||limit<=0){alert("Enter a monthly limit greater than zero.");return;}
  monthlyBudget=limit;localStorage.setItem("driftMonthlyBudget",String(monthlyBudget));localStorage.removeItem("driftBudgets");
  closeModal("budgetModal");renderBudgets();
});
$("seeAll").addEventListener("click",()=>showScreen("summaryScreen"));
$("searchBtn").addEventListener("click",()=>{
  const query=prompt("Search expense name or category");if(!query)return;
  const matches=expenses.filter(item=>`${item.name} ${item.category}`.toLowerCase().includes(query.toLowerCase()));
  alert(matches.length?matches.map(item=>`${item.date} · ${item.name||item.category}: ${fmt(item.amount)}`).join("\n"):"No matching expenses");
});
$("settingsBtn").addEventListener("click",()=>{
  $("currencySelect").value=settings.currency;$("settingsMessage").textContent="";$("settingsModal").classList.add("show");
});
$("closeSettings").addEventListener("click",()=>closeModal("settingsModal"));
$("settingsModal").addEventListener("click",event=>{if(event.target===$("settingsModal"))closeModal("settingsModal");});
$("currencySelect").addEventListener("change",()=>{
  settings.currency=$("currencySelect").value;localStorage.setItem("driftSettings",JSON.stringify(settings));renderAll();
});
$("exportData").addEventListener("click",()=>{
  const backup={format:"drift-expense-tracker",version:2,exportedAt:new Date().toISOString(),settings,expenses,customCategories,customCategoryIcons,monthlyBudget};
  const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),link=document.createElement("a");
  link.href=url;link.download=`drift-backup-${localDateKey(new Date())}.json`;link.click();URL.revokeObjectURL(url);
  $("settingsMessage").textContent="Backup downloaded.";
});
$("importFile").addEventListener("change",async event=>{
  const file=event.target.files[0];if(!file)return;
  try{
    const backup=JSON.parse(await file.text());
    if(!backup||backup.format!=="drift-expense-tracker"||![1,2].includes(backup.version)||!Array.isArray(backup.expenses))throw new Error("This file is not a supported Drift backup.");
    const restoredCategories=backup.version===2?(backup.customCategories===undefined?[]:backup.customCategories):[];
    const validCategories=Array.isArray(restoredCategories)&&restoredCategories.every(name=>typeof name==="string"&&name.trim()===name&&name.length>0&&name.length<=24&&!CATS.some(category=>category[0].toLocaleLowerCase()===name.toLocaleLowerCase()))&&new Set(restoredCategories.map(name=>name.toLocaleLowerCase())).size===restoredCategories.length;
    if(!validCategories)throw new Error("The backup contains invalid custom categories.");
    const restoredIcons=backup.version===2?(backup.customCategoryIcons===undefined?{}:backup.customCategoryIcons):{};
    const validIcons=restoredIcons&&typeof restoredIcons==="object"&&!Array.isArray(restoredIcons)&&Object.entries(restoredIcons).every(([name,icon])=>restoredCategories.includes(name)&&typeof icon==="string"&&icon.trim()&&icon.length<=8);
    if(!validIcons)throw new Error("The backup contains invalid custom category symbols.");
    const validExpenses=backup.expenses.every(item=>item&&typeof item.id==="string"&&Number.isFinite(item.amount)&&item.amount>0&&typeof item.category==="string"&&item.category.trim()===item.category&&item.category.length>0&&item.category.length<=24&&isValidDateKey(item.date));
    if(!validExpenses)throw new Error("The backup contains invalid expense data.");
    let restoredBudget=null;
    if(backup.version===1){
      if(!Array.isArray(backup.budgets)||!backup.budgets.every(item=>item&&Number.isFinite(item.limit)&&item.limit>0&&CATS.some(cat=>cat[0]===item.category)))throw new Error("The backup contains invalid budget data.");
      const combined=backup.budgets.reduce((sum,item)=>sum+item.limit,0);
      restoredBudget=combined||null;
    }else if(backup.monthlyBudget!==null){
      if(!Number.isFinite(backup.monthlyBudget)||backup.monthlyBudget<=0)throw new Error("The backup contains an invalid monthly budget.");
      restoredBudget=backup.monthlyBudget;
    }
    if(!confirm(`Restore ${backup.expenses.length} expenses${restoredBudget?` and a ${fmt(restoredBudget)} monthly budget`:""}? Current data will be replaced.`))return;
    expenses=backup.expenses;customCategories=restoredCategories;customCategoryIcons=restoredIcons;monthlyBudget=restoredBudget;
    if(backup.settings&&CURRENCY_CODES.includes(backup.settings.currency))settings={currency:backup.settings.currency};
    localStorage.setItem("driftExpenses",JSON.stringify(expenses));
    localStorage.setItem("driftCustomCategories",JSON.stringify(customCategories));
    localStorage.setItem("driftCustomCategoryIcons",JSON.stringify(customCategoryIcons));
    if(monthlyBudget)localStorage.setItem("driftMonthlyBudget",String(monthlyBudget));else localStorage.removeItem("driftMonthlyBudget");
    localStorage.removeItem("driftBudgets");localStorage.setItem("driftSettings",JSON.stringify(settings));
    $("currencySelect").value=settings.currency;$("settingsMessage").textContent="Backup restored.";renderAll();
  }catch(error){$("settingsMessage").textContent=error instanceof SyntaxError?"Could not read the backup file.":error.message;console.error("Unable to restore backup.",error);}
  finally{event.target.value="";}
});
$("clearData").addEventListener("click",()=>{
  if(!confirm("Permanently delete all expenses and budgets from this device? This cannot be undone."))return;
  expenses=[];customCategories=[];customCategoryIcons={};monthlyBudget=null;localStorage.removeItem("driftExpenses");localStorage.removeItem("driftCustomCategories");localStorage.removeItem("driftCustomCategoryIcons");localStorage.removeItem("driftMonthlyBudget");localStorage.removeItem("driftBudgets");renderPicker();renderAll();$("settingsMessage").textContent="All expenses and budgets were deleted.";
});
$("clock").textContent=new Date().toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",hour12:false});
renderPicker();renderAll();
