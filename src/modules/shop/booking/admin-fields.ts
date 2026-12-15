import { tAdmin, adminHtml as html, adminLocale } from '../../../admin/locale.ts';
import { parseExtraFields, sessionTimes, type BookingDetails } from './domain.ts';

type Html = ReturnType<typeof html>;
const weekdayLabels = () => adminLocale() === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['일', '월', '화', '수', '목', '금', '토'];

function field(id: string, label: string, control: Html, help = '') {
  return html`<div class="field"><label for="${id}">${tAdmin(label)}</label>${control}${help ? html`<small>${tAdmin(help)}</small>` : ''}</div>`;
}

/** 상품 등록·편집 화면에 붙는 예약 정보 입력. 저장할 때 booking=1 이면 예약 상품으로 처리한다. */
export function bookingFieldsSection(details?: BookingDetails | null) {
  const mode = details?.booking_mode ?? 'session';
  const mask = details?.weekdays ?? 127;
  const times = details ? sessionTimes(details).filter(Boolean) : ['11:00', '14:00'];
  const presetHours = ['09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21'];
  const presetIntervals = [
    { step: 60, label: '1시간' },
    { step: 30, label: '30분' },
    { step: 15, label: '15분' },
  ];
  const extraFields = parseExtraFields(details?.extra_fields_json);
  return html`<input type="hidden" name="booking" value="1"/>
    <section class="panel product-fulfillment-panel booking-fields-panel" data-booking-fields>
      <div class="panel-heading"><h3>${tAdmin('예약 정보')}</h3></div>
      <div class="field-grid">
        ${field('booking-deposit', '단위당 예약금(원)', html`<input id="booking-deposit" name="booking_deposit" type="number" min="0" max="100000000" value="${details?.deposit ?? 0}" required/>`,
          '무통장으로 미리 받는 금액입니다. 판매 가격과 같으면 전액 선입금, 0원이면 입금 없이 바로 확정됩니다. 나머지는 현장 결제로 안내합니다.')}
        ${field('booking-unit', '수량 단위', html`<input id="booking-unit" name="booking_unit_label" maxlength="10" value="${details?.unit_label ?? '명'}" required/>`, '예약 수량을 세는 단위입니다. 예: 명, 팀, 개, 실')}
        ${field('booking-capacity', '정원', html`<input id="booking-capacity" name="booking_capacity" type="number" min="1" max="10000" value="${details?.capacity ?? 10}" required/>`, '수량 단위 기준입니다. 회차 방식은 회차당, 하루 단위는 하루 전체 정원입니다.')}
        ${field('booking-group', '정원 공유 그룹', html`<input id="booking-group" name="booking_capacity_group" maxlength="40" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value="${details?.capacity_group ?? ''}" placeholder="workshop"/>`,
          '같은 공간·담당자를 쓰는 상품끼리 같은 이름을 넣으면 같은 날짜·회차의 예약 수량을 함께 계산합니다. 비우면 상품별로 따로 계산합니다.')}
        ${field('booking-min', '1건 최소 수량', html`<input id="booking-min" name="booking_min_quantity" type="number" min="1" max="10000" value="${details?.min_quantity ?? 1}" required/>`)}
        ${field('booking-max', '1건 최대 수량', html`<input id="booking-max" name="booking_max_quantity" type="number" min="1" max="10000" value="${details?.max_quantity ?? 10}" required/>`)}
        ${field('booking-duration', '소요 시간(분)', html`<input id="booking-duration" name="booking_duration_minutes" type="number" min="1" max="1440" value="${details?.duration_minutes ?? ''}"/>`)}
        ${field('booking-mode', '예약 방식', html`<select id="booking-mode" name="booking_mode" data-booking-mode><option value="session"${mode === 'session' ? html` selected` : ''}>${tAdmin('회차(시간대) 선택')}</option><option value="daily"${mode === 'daily' ? html` selected` : ''}>${tAdmin('하루 단위')}</option></select>`,
          '회차: 정해진 시작 시간 중에서 고릅니다. 하루 단위: 날짜만 고릅니다.')}
      </div>
      <div
        class="field full booking-subsection booking-times-box"
        data-booking-times-section
        ${mode === 'daily' ? html` hidden` : ''}
      >
        <div class="booking-subsection__head">
          <div>
            <label for="booking-time-picker">${tAdmin('회차 시작 시간')}</label>
            <small>${tAdmin('고객이 선택할 시작 시간을 추가하세요. 등록된 시간은 자동으로 시간순 정렬됩니다.')}</small>
          </div>
          <div class="booking-times-controls">
            <input id="booking-time-picker" type="time" value="11:00" step="300" data-booking-time-picker/>
            <button class="button ghost" type="button" data-booking-time-add>+ ${tAdmin('회차 추가')}</button>
          </div>
        </div>
        <input type="hidden" id="booking-times" name="booking_session_times" value="${times.join(', ')}" data-booking-times-input/>
        <div
          class="booking-times-chips"
          data-booking-times-chips
          data-empty-text="${tAdmin('등록된 회차가 없습니다. 아래에서 시간을 추가해 주세요.')}"
          data-remove-aria="${tAdmin('회차 삭제')}"
        >
          ${times.length
            ? times.map(time => html`<span class="booking-time-chip" data-time="${time}"><strong>${time}</strong><button type="button" data-booking-time-remove="${time}" aria-label="${time} ${tAdmin('회차 삭제')}">×</button></span>`)
            : html`<span class="booking-times-empty">${tAdmin('등록된 회차가 없습니다. 아래에서 시간을 추가해 주세요.')}</span>`}
        </div>
        <div class="booking-times-presets-panel">
          <div class="booking-times-presets__bar">
            <span class="booking-times-presets__label">${tAdmin('빠른 선택')}</span>
            <div class="booking-minute-tabs" role="tablist" aria-label="${tAdmin('시간 간격 선택')}">
              ${presetIntervals.map((item, idx) => html`<button type="button" role="tab" class="booking-minute-tab${idx === 0 ? ' is-active' : ''}" data-booking-interval-tab="${String(item.step)}" aria-selected="${idx === 0 ? 'true' : 'false'}">${tAdmin(item.label)}</button>`)}
            </div>
          </div>
          <div class="booking-times-presets" role="group" aria-label="${tAdmin('자주 쓰는 시간 빠른 선택')}" data-booking-preset-grid>
            ${presetHours.map(hour => {
              const time = `${hour}:00`;
              return html`<button type="button" class="booking-time-preset${times.includes(time) ? ' is-active' : ''}" data-booking-time-preset="${time}" aria-pressed="${times.includes(time) ? 'true' : 'false'}">${time}</button>`;
            })}
          </div>
        </div>
      </div>
      <div class="field full booking-subsection booking-weekdays-box">
        <div class="booking-subsection__head">
          <div>
            <label for="booking-weekday-0">${tAdmin('운영 요일')}</label>
            <small>${tAdmin('쉬는 요일은 클릭해 해제하세요. 특정 날짜만 쉬려면 휴무일을 사용합니다.')}</small>
          </div>
        </div>
        <div class="booking-weekdays" role="group" aria-label="${tAdmin('운영 요일')}">
          ${weekdayLabels().map((label, day) => html`<label class="booking-weekday-pill"><input id="${'booking-weekday-' + day}" type="checkbox" name="${'booking_weekday_' + day}" value="1"${mask & (1 << day) ? html` checked` : ''}/><span>${label}</span></label>`)}
        </div>
      </div>
      <div class="booking-subsection">
        <div class="field-grid">
          ${field('booking-starts', '운영 시작일', html`<input id="booking-starts" name="booking_starts_on" type="date" value="${details?.starts_on ?? ''}"/>`, '비우면 제한 없이 운영합니다.')}
          ${field('booking-ends', '운영 종료일', html`<input id="booking-ends" name="booking_ends_on" type="date" value="${details?.ends_on ?? ''}"/>`, '비우면 제한 없이 운영합니다.')}
          ${field('booking-notice', '최소 예약 시점(시간 전)', html`<input id="booking-notice" name="booking_min_notice_hours" type="number" min="0" max="8760" value="${details?.min_notice_hours ?? 24}" required/>`, '이용 시작 몇 시간 전까지 예약을 받을지 정합니다.')}
          ${field('booking-ahead', '예약 가능 범위(일)', html`<input id="booking-ahead" name="booking_book_ahead_days" type="number" min="1" max="730" value="${details?.book_ahead_days ?? 60}" required/>`, '오늘부터 며칠 뒤까지 예약을 받을지 정합니다.')}
        </div>
      </div>
      <div class="field full booking-subsection booking-extra-fields">
        <div class="booking-subsection__head">
          <div>
            <label>${tAdmin('상세 정보 항목 (선택)')}</label>
            <small>${tAdmin('상세 페이지에 추가로 표시할 항목(예: 장소, 연령, 준비물 등)을 필요할 때만 추가하세요. 비워 두면 표시되지 않습니다.')}</small>
          </div>
          <button class="button ghost" type="button" data-booking-extra-add>+ ${tAdmin('항목 추가')}</button>
        </div>
        <input type="hidden" name="booking_extra_fields" value="${JSON.stringify(extraFields)}" data-booking-extra-input/>
        <div
          class="booking-extra-fields__list"
          data-booking-extra-list
          data-label-placeholder="${tAdmin('항목명 (예: 장소)')}"
          data-value-placeholder="${tAdmin('내용')}"
          data-label-aria="${tAdmin('항목명')}"
          data-value-aria="${tAdmin('내용')}"
          data-remove-label="${tAdmin('삭제')}"
          data-remove-aria="${tAdmin('항목 삭제')}"
          data-error-msg="${tAdmin('상세 정보 항목의 항목명과 내용을 모두 입력하거나 빈 행을 삭제해 주세요.')}"
        >
          ${extraFields.map(item => html`<div class="booking-extra-fields__row" data-booking-extra-row>
            <input type="text" maxlength="40" value="${item.label}" placeholder="${tAdmin('항목명 (예: 장소)')}" aria-label="${tAdmin('항목명')}" data-booking-extra-label/>
            <input type="text" maxlength="300" value="${item.value}" placeholder="${tAdmin('내용')}" aria-label="${tAdmin('내용')}" data-booking-extra-value/>
            <button class="button ghost" type="button" data-booking-extra-remove aria-label="${tAdmin('항목 삭제')}">${tAdmin('삭제')}</button>
          </div>`)}
        </div>
      </div>
    </section>`;
}

/** 저장 시 예약 정보를 상품에 붙인다. 서비스 상품일 때만 들어간다. */
export function bookingDetailsStatement(db: D1Database, productId: string, details: BookingDetails, now = Date.now()) {
  return db.prepare(`INSERT INTO product_booking_details(product_id,deposit,duration_minutes,booking_mode,session_times,capacity,capacity_group,unit_label,
      min_quantity,max_quantity,weekdays,starts_on,ends_on,min_notice_hours,book_ahead_days,extra_fields_json,updated_at)
    SELECT id,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? FROM products WHERE id=? AND catalog_type='service'
    ON CONFLICT(product_id) DO UPDATE SET deposit=excluded.deposit,duration_minutes=excluded.duration_minutes,booking_mode=excluded.booking_mode,
      session_times=excluded.session_times,capacity=excluded.capacity,capacity_group=excluded.capacity_group,unit_label=excluded.unit_label,
      min_quantity=excluded.min_quantity,max_quantity=excluded.max_quantity,weekdays=excluded.weekdays,starts_on=excluded.starts_on,ends_on=excluded.ends_on,
      min_notice_hours=excluded.min_notice_hours,book_ahead_days=excluded.book_ahead_days,extra_fields_json=excluded.extra_fields_json,updated_at=excluded.updated_at`)
    .bind(details.deposit, details.duration_minutes, details.booking_mode, details.session_times, details.capacity, details.capacity_group, details.unit_label,
      details.min_quantity, details.max_quantity, details.weekdays, details.starts_on, details.ends_on, details.min_notice_hours, details.book_ahead_days,
      details.extra_fields_json, now, productId);
}
