/* Static dashboard markup, taken from the <body> of FTL_Airport_Dashboard.html.
   The engine owns this DOM imperatively, so React never re-renders it. */
import { LOGO_SRC } from '../assets/logo.js';

export const getMarkup = () => `

<header style="display:none">
  <svg id="waves" viewBox="0 0 1200 26" preserveAspectRatio="none"><path d="M0 21 H1200 V26 H0 Z" fill="#bff0f7" opacity=".85"/><path d="M0 13 H1200" stroke="#dff4f8" stroke-width="2.2" stroke-dasharray="30 24" opacity=".7"/></svg>
  <div class="logo"><img id="logoImg" src="${LOGO_SRC}" alt="ILS Egypt"></div>
  <div class="vdiv"></div>
  <div><div class="h-kicker"><svg class="glyph" viewBox="0 0 36 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M2 13l11-2 6-8h3l-3 8 10-1 4-3h2l-2 5 2 5h-2l-4-3-10-1 3 8h-3l-6-8-11-2z"/></svg><span id="hKicker">ILS EGYPT · FTL AIRPORT</span></div><div class="h-title disp" id="hTitle">FTL Airport Dashboard</div><div class="h-sub" id="hSub">Air shipments · Import & Export · Operations</div></div>
  <div class="spacer"></div>
  <span class="tag" id="dataTag">No data loaded</span>
  <button class="hbtn" id="qualityBtn" onclick="__FTL__.openQuality()" style="display:none">Data quality</button>
  
  <input type="file" id="fileInput" accept=".xlsx,.xls" multiple>
  <button class="hbtn" id="uploadBtn" onclick="__FTL__.openTptUpload()" style="display:none">Upload File</button>
  <button class="hbtn" id="entryBtn" onclick="__FTL__.showEntry(true)" style="display:none">Data entry</button>
  <button class="hbtn" id="dashBtn" onclick="__FTL__.showEntry(false);__FTL__.showDash(true)" style="display:none">Dashboard</button>
  <button class="hbtn" id="clearBtn" onclick="__FTL__.clearData()" title="مسح وتفريغ الجدول للبدء من جديد">Clear</button>
  <button class="hbtn" id="exportBtn" onclick="__FTL__.openExport()" style="display:none">Export Dashboard</button>
  <button class="hbtn" id="helpBtn" onclick="__FTL__.openHelp()">Help</button>
  <button class="hbtn" id="langBtn" onclick="__FTL__.toggleLang()">عربي</button>
  <button class="hbtn" id="themeBtn" onclick="__FTL__.toggleTheme()" aria-label="Theme">🌙</button>
  <button class="hbtn" id="panelToggle" onclick="__FTL__.togglePanel()" style="display:none">Fields</button>
</header>

<div class="wrap">
<main>
  <section id="entryView" style="display:none">
    <div class="opwrap">
      <div class="opcard" id="opForm">
        <div class="ophead">
          <div><div class="opref" id="opRef">OPS-…</div><div class="opsub" id="opSub"></div></div>
          <button class="ebtn" id="opToggle" onclick="__FTL__.toggleOpForm()"></button>
        </div>
        <div class="opgrid" id="opGrid"></div>
        <div class="opfoot">
          <div class="opcount"><label id="lOpCount"></label><div class="opstepper" role="group" aria-label="Transport row count"><button type="button" id="opCountMinus" onclick="__FTL__.stepOpCount(-1)" aria-label="Decrease">−</button><input type="text" inputmode="numeric" id="opCount" min="1" max="200" value="1" aria-label="Count"><button type="button" id="opCountPlus" onclick="__FTL__.stepOpCount(1)" aria-label="Increase">+</button></div></div>
          <button class="ebtn go" id="opCreate" onclick="__FTL__.createOperation()"></button>
          <span class="ophint" id="opHint"></span>
        </div>
      </div>
    </div>

    <div class="ebar">
      <div class="etabs">
        <button class="etab on" data-dir="Import"><span class="ico">↓</span><span class="lbl"></span><span class="cnt"></span></button>
        <button class="etab" data-dir="Export"><span class="ico">↑</span><span class="lbl"></span><span class="cnt"></span></button>
        <button type="button" class="etab etab-delivered" id="deliveredOpen" onclick="__FTL__.openDelivered()">
          <span class="ico"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="text-emerald-600"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg></span>
          <span class="lbl" id="deliveredOpenLbl">Delivered shipments</span>
          <span class="cnt" id="deliveredOpenCnt">0</span>
        </button>
        <button type="button" class="etab etab-inactive" id="inactiveOpen" onclick="__FTL__.openInactive()">
          <span class="ico"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="text-rose-600"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg></span>
          <span class="lbl" id="inactiveOpenLbl">Inactive</span>
          <span class="cnt" id="inactiveOpenCnt">0</span>
        </button>
        <button type="button" class="ebtn" id="entryUpload" onclick="__FTL__.openTptUpload()" style="display:none">Upload File</button>
      </div>
      <div class="espacer"></div>
      <div id="eStatus" class="estatus" style="display:none"></div>
      <div class="ebar-actions">
        <button class="ebtn" onclick="__FTL__.openTripExport()" id="eSave">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>
          <span id="eSaveText">Save as Excel</span>
        </button>
        <button class="ebtn" onclick="__FTL__.emailEntry()" id="eMail">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
          <span id="eMailText">Email it</span>
        </button>
        <button class="ebtn" onclick="__FTL__.toggleLang()" id="ebarLang">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
          <span id="ebarLangText">عربي</span>
        </button>
        <button class="ebtn go" id="eApply" onclick="__FTL__.applyEntry()" style="display:none"></button>
      </div>
    </div>
    <div id="entryGridWrap">
      <div class="ftl-filter-card">
        <!-- One wrapping row: quick search (Ctrl+K), rules, Sort by, count and Copy -->
        <div class="triptools trip-one-row">
          <div class="trip-quick-search-wrap" id="entryQuickSearchWrap">
            <span class="trip-search-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            </span>
            <input type="text" id="entryQuickSearch" class="trip-quick-search-input" placeholder="Search by Shipment #, MAWB, HAWB, Client, Transporter, Truck Plate, Driver... (Ctrl + K)" autocomplete="off" />
            <button type="button" id="entryQuickSearchClear" class="trip-quick-search-clear" title="Clear search" style="display:none">✕</button>
            <kbd class="trip-quick-search-kbd">Ctrl K</kbd>
          </div>
          <div class="tripsearch" id="tripSearch"></div>
          <span id="tripSearchCount" class="tripcount"></span>
          <div class="tripsort">
            <label for="tripSortKey" id="tripSortLabel">Sort by</label>
            <select id="tripSortKey"></select>
            <select id="tripSortDir" aria-label="Sort direction">
              <option value="asc">A → Z</option>
              <option value="desc">Z → A</option>
            </select>
          </div>
          <span class="tripgrow"></span>
          <span class="chipst muted" id="sysOps"></span>
          <button class="ebtn" id="tripCopy" onclick="__FTL__.copySelectedTrips()" disabled></button>
        </div>
      </div>
      <div class="trip-page" id="tripPage" hidden>
        <span id="tripPageInfo"></span>
        <span class="psize-wrap" style="display:inline-flex;align-items:center;gap:4px;margin:0 6px">
          <label for="tripPageSize" id="tripPageSizeLbl" style="font-size:11px;color:var(--steel)">Per page:</label>
          <select id="tripPageSize" aria-label="Page size">
            <option value="10">10</option>
            <option value="20" selected>20</option>
            <option value="50">50</option>
            <option value="70">70</option>
            <option value="100">100</option>
          </select>
        </span>
        <button type="button" id="tripPagePrev" aria-label="Previous shipments">‹</button>
        <div id="tripPageNums" class="trip-page-nums" style="display:inline-flex;gap:4px"></div>
        <button type="button" id="tripPageNext" aria-label="Next shipments">›</button>
      </div>
      <div class="egrid-top-scroll" id="eGridTopScroll" aria-hidden="true"><div class="egrid-top-scroll-inner" id="eGridTopScrollInner"></div></div>
      <div class="egrid"><table id="eTable"><thead id="eHead"></thead><tbody id="eBody"></tbody></table><div id="eEmpty" class="eempty" style="display:none"></div></div>
    </div>
    <div id="entryArchiveSlot" style="display:none"></div>
    <div id="eLists" hidden></div>
    <div class="modal" id="deliveredModal"><div class="box delivered-box"><div class="delivered-title"><h2 id="deliveredTitle">Delivered shipments</h2><button type="button" class="ebtn" onclick="__FTL__.closeM('deliveredModal')" aria-label="Close">✕</button></div><p id="deliveredCount"></p><div class="delivered-tools"><button type="button" class="ebtn" id="deliveredSelectAll" onclick="__FTL__.toggleAllDelivered()"></button><button type="button" class="ebtn" id="deliveredCopy" onclick="__FTL__.copyDeliveredTrips()" disabled></button><button type="button" class="ebtn" id="deliveredExport" onclick="__FTL__.openTripExport('delivered')"></button><button type="button" class="ebtn" id="deliveredMail" onclick="__FTL__.openMail('excel','delivered')"></button></div><div class="triptools delivered-filters"><div class="tripsearch" id="deliveredSearch"></div><span class="tripgrow"></span><div class="tripsort"><label for="deliveredSortKey" id="deliveredSortLabel">Sort by</label><select id="deliveredSortKey"></select><select id="deliveredSortDir" aria-label="Sort direction"><option value="asc">Ascending ↑</option><option value="desc">Descending ↓</option></select></div></div><div class="delivered-actions" id="deliveredActions" hidden><label id="reopenLabel" for="reopenShipment"></label><select id="reopenShipment"></select><button type="button" class="ebtn" id="reopenAction" onclick="__FTL__.reopenSelectedShipment()"></button></div><div class="trip-page" id="deliveredPage"><button type="button" id="deliveredPrev" onclick="__FTL__.pageDelivered(-1);__FTL__.renderDelivered()">‹</button><span id="deliveredPageInfo"></span><button type="button" id="deliveredNext" onclick="__FTL__.pageDelivered(1);__FTL__.renderDelivered()">›</button></div><div class="delivered-scroll"><table id="deliveredTable"><thead id="deliveredHead"></thead><tbody id="deliveredBody"></tbody></table></div></div></div>
  </section>

  <div id="dash" style="display:none">
    <div class="dtabs" id="dirTabs">
      <button class="dtab on" data-dir="Import" id="dtImp"><span class="ico">↓</span><span class="lbl"></span><span class="cnt"></span></button>
      <button class="dtab" data-dir="Export" id="dtExp"><span class="ico">↑</span><span class="lbl"></span><span class="cnt"></span></button>
      <button class="dtab" data-dir="FCL" id="dtFcl" style="display:none" tabindex="-1" aria-hidden="true"><span class="ico">⇄</span><span class="lbl">FCL</span><span class="cnt"></span></button>
    </div>
    <select id="fDir" style="display:none"><option value=""></option></select>

    <section id="fclPanel" hidden>
      <div class="fcl-intro"><h2>FCL · Full Container Load</h2><p id="fclExplanation"></p></div>
      <div class="fcl-filters"><label id="fclLineLabel">Shipping line <select id="fclLine"></select></label><label id="fclSizeLabel">Container type <select id="fclSize"></select></label><label id="fclPortLabel">Transfer port <select id="fclPort"></select></label><label id="fclWindowLabel">Time window <select id="fclHours"><option value="24">24 hours</option><option value="12">12 hours</option><option value="6">6 hours</option></select></label></div>
      <div class="fcl-metrics" id="fclMetrics"></div><div id="fclCards" class="fcl-cards"></div>
    </section>
    <div class="rail">
      <div class="rrow">
        <div class="fld"><label for="dateBasis" id="lBasis">Date basis</label>
          <select id="dateBasis"><option value="load">Offloading date</option><option value="reqDate">Required offloading</option><option value="actDate">Actual offloading</option><option value="gateIn">Gate in</option><option value="free">Free-time end</option></select></div>
        <div class="fld"><label for="dFrom" id="lFrom">From</label><input type="date" id="dFrom"></div>
        <div class="fld"><label for="dTo" id="lTo">To</label><input type="date" id="dTo"></div>
        <div class="fld"><label id="lQuick">Quick range</label>
          <div class="presets"><button class="chip" data-preset="30">Last 30 days</button><button class="chip" data-preset="90">Last 90 days</button><button class="chip on" data-preset="all">All time</button></div></div>
        <div class="fld"><label for="cFrom" id="lCreatedFrom">Created from</label><input type="date" id="cFrom"></div>
        <div class="fld"><label for="cTo" id="lCreatedTo">Created to</label><input type="date" id="cTo"></div>
        <div class="fld"><label id="deliveryFilterLabel" for="deliveryFilter">Delivery</label><select id="deliveryFilter"><option value="All">All shipments</option><option value="Open">Open</option><option value="Delivered">Delivered</option></select></div>
        <button class="reset" id="resetBtn" onclick="__FTL__.resetFilters()">Clear filters</button>
      </div>
      <div class="rsep"></div>
      <div class="rrow">
        <div class="fld"><label for="fClient" id="lClient">Client</label><select id="fClient"><option value="">All clients</option></select></div>
        <div class="fld"><label for="fTrucker" id="lTrucker">Trucker</label><select id="fTrucker"><option value="">All truckers</option></select></div>
        <div class="fld"><label for="fDest" id="lDest">Site</label><select id="fDest"><option value="">All sites</option></select></div>
                <div class="fld"><label for="fOper" id="lOper">Operations staff</label><select id="fOper"><option value="">Everyone</option></select></div>
        <div class="fld"><label for="fLine" id="lLine">Shipping line</label><select id="fLine"><option value="">All lines</option></select></div>
        <div class="fld" id="fldPort"><label for="fPort" id="lPort">Port</label><select id="fPort"><option value="">All ports</option></select></div>
        <div class="fld" id="fldFrom"><label for="fFrom" id="lFrom2">FROM</label><select id="fFrom"><option value="">All</option></select></div>
        <div class="fld" id="fldTo"><label for="fTo" id="lTo2">TO</label><select id="fTo"><option value="">All</option></select></div>
        <div class="fld" id="fldRisk"><label for="fRisk" id="lRisk">Demurrage</label><select id="fRisk"><option value="">All trips</option></select></div>
      </div>
    </div>
    <div id="activeNote"></div>

    <div class="kpis">
      <div class="kpi" id="kpiTrips"><div class="k-top"><span class="k-ico">🚛</span><span class="k-label" id="lTrips"></span></div><div class="k-val" id="kTrips">–</div><div class="k-sub" id="kTripsSub"></div><div class="spark" id="sTrips"></div></div>
      <div class="kpi aqua" id="kpiCont"><div class="k-top"><span class="k-ico">📦</span><span class="k-label" id="lCont"></span></div><div class="k-val" id="kCont">–</div><div class="k-sub" id="kContSub"></div><div class="spark" id="sCont"></div></div>
      <div class="kpi" id="kpiClients"><div class="k-top"><span class="k-ico">🏭</span><span class="k-label" id="lClients"></span></div><div class="k-val" id="kClients">–</div><div class="k-sub" id="kClientsSub"></div></div>
      <div class="kpi sand" id="kpiTruckers"><div class="k-top"><span class="k-ico">🤝</span><span class="k-label" id="lTruckers"></span></div><div class="k-val" id="kTruckers">–</div><div class="k-sub" id="kTruckersSub"></div></div>
      <div class="kpi bad" id="kpiRisk"><div class="k-top"><span class="k-ico">⚠️</span><span class="k-label" id="lRiskK"></span></div><div class="k-val" id="kRisk">–</div><div class="k-sub" id="kRiskSub"></div></div>
      <div class="kpi good" id="kpiFree"><div class="k-top"><span class="k-ico">🕓</span><span class="k-label" id="lFree"></span></div><div class="k-val" id="kFree">–</div><div class="k-sub" id="kFreeSub"></div></div>
      <div class="kpi" id="kpiOper"><div class="k-top"><span class="k-ico">👥</span><span class="k-label" id="lOperK"></span></div><div class="k-val" id="kOper">–</div><div class="k-sub" id="kOperSub"></div></div>
      <div class="kpi warn" id="kpiTrucks"><div class="k-top"><span class="k-ico">🚚</span><span class="k-label" id="lTrucks"></span></div><div class="k-val" id="kTrucks">–</div><div class="k-sub" id="kTrucksSub"></div></div>
      <div class="kpi good" id="kpiCut"><div class="k-top"><span class="k-ico">⏰</span><span class="k-label" id="lCut"></span></div><div class="k-val" id="kCut">–</div><div class="k-sub" id="kCutSub"></div></div>
      <div class="kpi" id="kpiShip"><div class="k-top"><span class="k-ico">📄</span><span class="k-label" id="lShip"></span></div><div class="k-val" id="kShip">–</div><div class="k-sub" id="kShipSub"></div></div>
      <div class="kpi good" id="kpiOnTime"><div class="k-top"><span class="k-ico">🎯</span><span class="k-label" id="lOnTime"></span></div><div class="k-val" id="kOnTime">–</div><div class="k-sub" id="kOnTimeSub"></div></div>
      <div class="kpi bad" id="kpiOffDelay"><div class="k-top"><span class="k-ico">⏱️</span><span class="k-label" id="lOffDelay"></span></div><div class="k-val" id="kOffDelay">–</div><div class="k-sub" id="kOffDelaySub"></div></div>
      <div class="kpi" id="kpiTransit"><div class="k-top"><span class="k-ico">🛣️</span><span class="k-label" id="lTransit"></span></div><div class="k-val" id="kTransit">–</div><div class="k-sub" id="kTransitSub"></div></div>
      <div class="kpi aqua" id="kpiDestU"><div class="k-top"><span class="k-ico">📍</span><span class="k-label" id="lDestU"></span></div><div class="k-val" id="kDestU">–</div><div class="k-sub" id="kDestUSub"></div></div>
      <div class="kpi" id="kpiPortU"><div class="k-top"><span class="k-ico">⚓</span><span class="k-label" id="lPortU"></span></div><div class="k-val" id="kPortU">–</div><div class="k-sub" id="kPortUSub"></div></div>
      <div class="kpi aqua" id="kpiRoute"><div class="k-top"><span class="k-ico">🛣️</span><span class="k-label" id="lRoute"></span></div><div class="k-val" id="kRoute">–</div><div class="k-sub" id="kRouteSub"></div></div>
    </div>

    <div class="card insights" id="insCard"><h3 id="insH"></h3><div class="sub" id="insSub"></div><ul id="insightList"></ul></div>

    <div class="grid">
      <div class="card s8"><h3 data-c="chMonthly"></h3><div class="sub"></div><div class="ch"><canvas id="chMonthly"></canvas></div></div>
      <div class="card s4"><h3 data-c="chDir"></h3><div class="sub"></div><div class="ch"><canvas id="chDir"></canvas></div></div>

      <div class="card s12"><h3 data-c="chDaily"></h3><div class="sub"></div><div class="ch"><canvas id="chDaily"></canvas></div></div>

      <div class="card s6"><h3 data-c="chClient"></h3><div class="sub"></div><div class="ch"><canvas id="chClient"></canvas></div></div>
      <div class="card s6"><h3 data-c="chTrucker"></h3><div class="sub"></div><div class="ch"><canvas id="chTrucker"></canvas></div></div>

      <div class="card s7"><h3 data-c="chRiskClient"></h3><div class="sub"></div><div class="ch"><canvas id="chRiskClient"></canvas></div></div>
      <div class="card s5"><h3 data-c="chFree"></h3><div class="sub"></div><div class="ch"><canvas id="chFree"></canvas></div></div>

      <div class="card s5"><h3 data-c="chDest"></h3><div class="sub"></div><div class="ch"><canvas id="chDest"></canvas></div></div>
      <div class="card s4"><h3 data-c="chLine"></h3><div class="sub"></div><div class="ch"><canvas id="chLine"></canvas></div></div>
      <div class="card s6"><h3 data-c="chPort"></h3><div class="sub"></div><div class="ch"><canvas id="chPort"></canvas></div></div>
      <div class="card s6"><h3 data-c="chRoute"></h3><div class="sub"></div><div class="ch"><canvas id="chRoute"></canvas></div></div>
      <div class="card s7"><h3 data-c="chOffDelay"></h3><div class="sub"></div><div class="ch"><canvas id="chOffDelay"></canvas></div></div>
      <div class="card s5"><h3 data-c="chOnTime"></h3><div class="sub"></div><div class="ch"><canvas id="chOnTime"></canvas></div></div>
      <div class="card s4"><h3 data-c="chStatus"></h3><div class="sub"></div><div class="ch"><canvas id="chStatus"></canvas></div></div>
      <div class="card s12"><h3 data-c="chDelayTrucker"></h3><div class="sub"></div><div class="ch"><canvas id="chDelayTrucker"></canvas></div></div>

      <div class="card s6"><h3 data-c="chOper"></h3><div class="sub"></div><div class="ch"><canvas id="chOper"></canvas></div></div>
      <div class="card s6"><h3 data-c="chTruckerClient"></h3><div class="sub"></div><div class="ch"><canvas id="chTruckerClient"></canvas></div></div>
    </div>
  </div>
</main>

<aside id="fieldsPanel" style="display:none">
  <div class="f-head"><b id="fieldsTitle">Fields</b><span style="font-size:11px;color:var(--steel)" id="fieldsMeta"></span></div>
  <input class="f-search" id="fieldSearch">
  <div id="fieldGroups"></div>
</aside>
</div>

<div class="fpop" id="fpop"></div>

<div class="modal" id="hModal"><div class="box"><h2><span id="hTitleTxt"></span><button onclick="__FTL__.closeM('hModal')">×</button></h2>
  <input class="f-search" id="helpSearch" style="margin:12px 0 4px;width:100%"><div id="hBody"></div></div></div>
<div class="modal" id="qModal"><div class="box"><h2><span id="qTitleTxt"></span><button onclick="__FTL__.closeM('qModal')">×</button></h2><div id="qBody"></div></div></div>
<div class="modal" id="rModal"><div class="box wide"><h2><span id="rTitleTxt"></span><button onclick="__FTL__.closeM('rModal')">×</button></h2>
  <div class="xtabs" id="xtabs"></div>
  <div class="xmeta"><input class="search" id="rSearch" style="max-width:300px"><span id="rMeta"></span></div>
  <div class="xwrap"><table id="rTable"></table></div></div></div>
<div class="modal" id="xModal"><div class="box"><h2><span id="xTitleTxt"></span><button onclick="__FTL__.closeM('xModal')">×</button></h2>
  <p class="xhint" id="xHint"></p>
  <div class="xsec"><label class="xall"><input type="checkbox" id="xCover" checked> <b id="xCoverL"></b></label></div>
  <div class="xsec"><label class="xall"><input type="checkbox" id="xInsights" checked> <b id="xInsightsL"></b></label></div>
  <div class="xsec"><label class="xall"><input type="checkbox" id="xKpiAll" checked onchange="__FTL__.xToggleAll('kpi',this.checked)"> <b id="xKpiL"></b></label><div class="xgrid" id="xKpis"></div></div>
  <div class="xsec"><label class="xall"><input type="checkbox" id="xChAll" checked onchange="__FTL__.xToggleAll('ch',this.checked)"> <b id="xChL"></b></label><div class="xgrid" id="xCharts"></div></div>
  <div class="xfoot"><span id="xCount"></span><button class="hbtn" id="xMail" onclick="__FTL__.closeM('xModal');__FTL__.openMail('dash')" style="background:var(--mist);color:var(--ink)"></button><button class="hbtn primary xgo" id="xGo" onclick="__FTL__.runExport()"></button></div>
</div></div>
<div id="exportRoot"></div>
<div class="modal" id="dModal"><div class="box wide"><h2><span id="dTitleTxt"></span><button onclick="__FTL__.closeM('dModal')">×</button></h2>
  <div id="dBody"></div></div></div>
<div class="modal" id="mModal"><div class="box" style="max-width:760px"><h2><span id="mTitleTxt"></span><button onclick="__FTL__.closeM('mModal')" class="modal-close-btn" aria-label="Close">×</button></h2>
  <div id="mBody"></div>
  <div class="xfoot">
    <button type="button" class="hbtn xcancel" id="mCancel" onclick="__FTL__.closeM('mModal')">Cancel</button>
    <div style="display:flex;align-items:center;gap:8px">
      <button type="button" class="hbtn" id="mCopyReply" onclick="__FTL__.copyMailForReply()"></button>
      <button class="hbtn primary xgo" id="mGo" onclick="__FTL__.sendMail()"></button>
    </div>
  </div></div></div>
<div class="modal" id="mToAlertModal" style="z-index:10050"><div class="box" style="max-width:390px;text-align:center;padding:26px 22px;border-radius:20px;background:#fff;box-shadow:0 30px 70px rgba(0,0,0,0.35)">
  <div style="width:48px;height:48px;margin:0 auto 14px;display:flex;align-items:center;justify-content:center;border-radius:16px;background:#ffe4e6;color:#e11d48">
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
  </div>
  <h4 id="mToAlertTitle" style="font-size:16px;font-weight:700;color:#0f172a;margin-bottom:8px"></h4>
  <p id="mToAlertDesc" style="font-size:12.5px;color:#64748b;line-height:1.6;margin-bottom:20px"></p>
  <button type="button" class="hbtn primary" id="mToAlertOk" onclick="__FTL__.closeMToAlert()" style="width:100%;height:40px;border-radius:12px;font-weight:700;font-size:13px;background:#0284c7;color:#fff;border:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center"></button>
</div></div>
<div class="modal" id="tripExportModal"><div class="box" style="max-width:760px"><h2><span id="tripExportTitle"></span><button onclick="__FTL__.closeM('tripExportModal')" class="modal-close-btn" aria-label="Close">×</button></h2><div id="tripExportBody"></div><div class="xfoot">
    <button type="button" class="hbtn xcancel" id="tripExportCancel" onclick="__FTL__.closeM('tripExportModal')">Cancel</button>
    <button class="hbtn primary xgo" onclick="__FTL__.saveTripExport()" id="tripExportGo"></button>
  </div></div></div>
<div class="modal ftl-modern-modal" id="uModal"><div class="box ubox-modern"><div class="uheader"><h3 class="utitle" id="uTitleTxt"></h3><button type="button" class="uclose-btn" onclick="__FTL__.closeM('uModal')" title="Close" aria-label="Close">✕</button></div><div id="uBody"></div></div></div>
<div class="modal" id="truckManifestModal">
  <div class="box manifest-box">
    <div class="manifest-header truck-theme">
      <div class="manifest-header-titles">
        <h3 id="truckManifestTitle">🚚 بيان حمولة الشاحنة والسائق (Truck Manifest)</h3>
        <span class="manifest-subtitle">كشف تفصيلي بالبضائع والطرود المحملة على هذه الشاحنة</span>
      </div>
      <div class="manifest-header-pills" id="truckManifestPills"></div>
      <div class="manifest-header-actions" id="truckManifestActions" style="display:flex;align-items:center;gap:8px"></div>
      <button type="button" class="close-btn" onclick="__FTL__.closeM('truckManifestModal')" aria-label="Close">✕</button>
    </div>
    <div class="manifest-body" id="truckManifestBody"></div>
  </div>
</div>

<div class="modal" id="shipmentBreakdownModal">
  <div class="box manifest-box">
    <div class="manifest-header shipment-theme">
      <div class="manifest-header-titles">
        <h3 id="shipmentBreakdownTitle">📦 بيان وتوزيع الشحنة على السيارات (Shipment Distribution)</h3>
        <span class="manifest-subtitle">أين شحنتي؟ كشف توزيع طرود الشحنة على سيارات النقل والسائقين</span>
      </div>
      <div class="manifest-header-pills" id="shipmentBreakdownPills"></div>
      <div class="manifest-header-actions" id="shipmentBreakdownActions" style="display:flex;align-items:center;gap:8px"></div>
      <button type="button" class="close-btn" onclick="__FTL__.closeM('shipmentBreakdownModal')" aria-label="Close">✕</button>
    </div>
    <div class="manifest-body" id="shipmentBreakdownBody"></div>
  </div>
</div>

<div class="modal" id="inactiveModal">
  <div class="box delivered-box inactive-box">
    <div class="delivered-title inactive-title">
      <h2 id="inactiveTitle">🗑️ الشحنات والعمليات غير النشطة (Inactive Archive)</h2>
      <button type="button" class="ebtn" onclick="__FTL__.closeM('inactiveModal')" aria-label="Close">✕</button>
    </div>
    <p id="inactiveCount"></p>
    <div class="delivered-tools">
      <button type="button" class="ebtn" id="inactiveSelectAll" onclick="__FTL__.toggleAllInactive()"></button>
      <button type="button" class="ebtn" id="inactiveCopy" onclick="__FTL__.copyInactiveTrips()" disabled></button>
      <button type="button" class="ebtn" id="inactiveExport" onclick="__FTL__.openTripExport('inactive')"></button>
      <button type="button" class="ebtn" id="inactiveMail" onclick="__FTL__.openMail('excel','inactive')"></button>
    </div>
    <div class="triptools delivered-filters">
      <div class="tripsearch" id="inactiveSearch"></div>
      <span class="tripgrow"></span>
    </div>
    <div class="delivered-actions read-only-audit" id="inactiveActions" style="background:#f8fafc;padding:8px 12px;border-radius:8px;font-size:12.5px;color:#64748b;display:flex;align-items:center;gap:6px;border:1px solid #e2e8f0;margin-bottom:8px">
      <span>🔒 أرشيف العمليات المحذوفة (سجل تدقيق تاريخي للقراءة فقط — غير قابل للتعديل أو الاسترجاع)</span>
    </div>
    <div class="trip-page" id="inactivePage">
      <button type="button" id="inactivePrev" onclick="__FTL__.pageInactive(-1);__FTL__.renderInactive()">‹</button>
      <span id="inactivePageInfo"></span>
      <button type="button" id="inactiveNext" onclick="__FTL__.pageInactive(1);__FTL__.renderInactive()">›</button>
    </div>
    <div class="delivered-scroll">
      <table id="inactiveTable"><thead id="inactiveHead"></thead><tbody id="inactiveBody"></tbody></table>
    </div>
  </div>
</div>

<div class="modal conflict-modal" id="ftlConflictModal" style="display:none;z-index:99999">
  <div class="box" style="max-width:520px;border-radius:16px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.25);border:1px solid #e2e8f0;padding:24px;background:#ffffff">
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:16px">
      <div style="width:40px;height:40px;border-radius:12px;background:#fff1f2;color:#e11d48;display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0">🔒</div>
      <div style="flex:1">
        <h3 id="ftlConflictTitle" style="margin:0;font-size:16px;font-weight:750;color:#0f172a">تعارض في قفل العملية والتعديل</h3>
        <p id="ftlConflictSub" style="margin:2px 0 0;font-size:12px;color:#64748b">حماية البيانات والتنافسية</p>
      </div>
      <button type="button" class="ebtn" onclick="__FTL__.closeM('ftlConflictModal')" style="padding:4px 8px;font-size:14px;border:none;background:transparent;cursor:pointer">✕</button>
    </div>
    <div id="ftlConflictBody" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;margin-bottom:20px;font-size:13px;line-height:1.6;color:#334155">
      <!-- Dynamic body -->
    </div>
    <div id="ftlConflictFoot" style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap">
      <button type="button" class="ebtn" id="ftlConflictCopyExcel" onclick="__FTL__.copyConflictData()" style="background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;padding:8px 14px;border-radius:8px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px">📊 <span id="ftlConflictCopyExcelTxt">نسخ كجدول إكسل</span></button>
      <button type="button" class="ebtn" onclick="__FTL__.closeM('ftlConflictModal')" style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;padding:8px 16px;border-radius:8px;font-weight:600;cursor:pointer">إغلاق</button>
      <button type="button" class="ebtn go" id="ftlConflictAction" style="padding:8px 16px;border-radius:8px;font-weight:700;cursor:pointer;display:none"></button>
    </div>
  </div>
</div>

<div class="modal ftl-merge-confirm-modal" id="ftlMergeConfirmModal" style="display:none;z-index:99999">
  <div class="box ftl-merge-confirm-box" onclick="event.stopPropagation()">
    <div class="ftl-mc-header">
      <div class="ftl-mc-icon-badge">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
        </svg>
      </div>
      <div class="ftl-mc-titles">
        <h3 id="ftlMergeConfirmTitle" class="ftl-mc-title">دمج العمود للشحنة</h3>
        <p id="ftlMergeConfirmSub" class="ftl-mc-sub">تنبيه اختلاف القيم بين النقلات</p>
      </div>
      <button type="button" class="ftl-mc-close-btn" onclick="__FTL__.closeM('ftlMergeConfirmModal')" aria-label="Close">✕</button>
    </div>
    <div class="ftl-mc-body" id="ftlMergeConfirmBody">
      <p id="ftlMergeConfirmMsg" class="ftl-mc-msg"></p>
    </div>
    <div class="ftl-mc-foot">
      <button type="button" class="ftl-mc-btn ftl-mc-btn-cancel" id="ftlMergeConfirmCancel" onclick="__FTL__.closeM('ftlMergeConfirmModal')">إلغاء</button>
      <button type="button" class="ftl-mc-btn ftl-mc-btn-confirm" id="ftlMergeConfirmOk">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
        </svg>
        <span id="ftlMergeConfirmOkTxt">نعم، ادمج واستخدم أول قيمة</span>
      </button>
    </div>
  </div>
</div>

<div class="modal ftl-merge-confirm-modal ftl-discard-confirm-modal" id="ftlDiscardConfirmModal" role="dialog" aria-modal="true" aria-labelledby="ftlDiscardConfirmTitle">
  <div class="box ftl-merge-confirm-box" onclick="event.stopPropagation()">
    <div class="ftl-mc-header">
      <div class="ftl-mc-icon-badge ftl-dc-icon-badge">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
          <line x1="12" y1="9" x2="12" y2="13"/>
          <line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>
      </div>
      <div class="ftl-mc-titles">
        <h3 id="ftlDiscardConfirmTitle" class="ftl-mc-title">تجاهل التعديلات غير المحفوظة؟</h3>
        <p id="ftlDiscardConfirmSub" class="ftl-mc-sub">إلغاء تعديل العملية</p>
      </div>
      <button type="button" class="ftl-mc-close-btn" onclick="__FTL__.closeM('ftlDiscardConfirmModal')" aria-label="Close">✕</button>
    </div>
    <div class="ftl-mc-body">
      <p id="ftlDiscardConfirmMsg" class="ftl-mc-msg"></p>
    </div>
    <div class="ftl-mc-foot">
      <button type="button" class="ftl-mc-btn ftl-mc-btn-cancel" id="ftlDiscardConfirmCancel">إبقاء التعديلات</button>
      <button type="button" class="ftl-mc-btn ftl-dc-btn-confirm" id="ftlDiscardConfirmOk">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 7v6h6"/>
          <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>
        </svg>
        <span id="ftlDiscardConfirmOkTxt">نعم، تجاهل التعديلات</span>
      </button>
    </div>
  </div>
</div>

<div class="modal ftl-status-history-modal" id="ftlStatusHistoryModal">
  <div class="ftl-status-history-drawer" id="ftlStatusHistoryDrawer" onclick="event.stopPropagation()">
    <!-- Header -->
    <div class="ftl-sh-header">
      <div class="ftl-sh-header-left">
        <div class="ftl-sh-icon-box">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
            <path d="M3 3v5h5"/>
            <path d="M12 7v5l4 2"/>
          </svg>
        </div>
        <div>
          <h3 id="ftlStatusHistTitle">Operation Status History</h3>
          <p id="ftlStatusHistSub">Audit Log &amp; Lifecycle Timeline</p>
        </div>
      </div>
      <button type="button" class="ftl-sh-close-btn" onclick="__FTL__.closeM('ftlStatusHistoryModal')" aria-label="Close">✕</button>
    </div>

    <!-- Operation Info Bar -->
    <div class="ftl-sh-infobar" id="ftlStatusHistInfo">
      <div class="ftl-sh-info-col">
        <span class="ftl-sh-info-lbl" id="ftlStatusHistRefLbl">Shipment / BL</span>
        <span class="ftl-sh-info-val" id="ftlStatusHistRef">—</span>
      </div>
      <div class="ftl-sh-info-col" id="ftlStatusHistClientCol">
        <span class="ftl-sh-info-lbl" id="ftlStatusHistClientLbl">Client</span>
        <span class="ftl-sh-info-val" id="ftlStatusHistClient">—</span>
      </div>
      <div class="ftl-sh-info-col ftl-sh-info-end">
        <span class="ftl-sh-info-lbl" id="ftlStatusHistStatusLbl">Current</span>
        <span class="ftl-sh-status-pill open" id="ftlStatusHistStatusBadge">
          <span class="ftl-sh-status-dot open" id="ftlStatusHistStatusDot"></span>
          <span id="ftlStatusHistStatusText">Open</span>
        </span>
      </div>
    </div>

    <!-- Timeline Body -->
    <div class="ftl-sh-body" id="ftlStatusHistBody">
      <!-- Dynamic timeline items rendered here -->
    </div>

    <!-- Footer -->
    <div class="ftl-sh-footer">
      <span class="ftl-sh-footer-lock">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-1px;margin-inline-end:5px">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
        <span id="ftlStatusHistFooterText">Immutable Audit Log</span>
      </span>
      <button type="button" class="ftl-sh-footer-close" onclick="__FTL__.closeM('ftlStatusHistoryModal')" id="ftlStatusHistCloseBtn">Close</button>
    </div>
  </div>
</div>

<div class="toast" id="toast" role="status" aria-live="polite"></div>
`;
