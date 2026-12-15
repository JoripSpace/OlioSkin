export const ADMIN_INVENTORY_JS = String.raw`
const inventoryDialog = one('[data-inventory-dialog]');
if (inventoryDialog) {
  const form = one('[data-inventory-adjust]', inventoryDialog);
  const quantity = form.elements.namedItem('quantityDelta');
  const save = one('button[type="submit"]', form);
  const cancel = one('[data-inventory-close]', form);
  all('[data-inventory-open]').forEach(trigger => trigger.addEventListener('click', () => {
    form.reset();
    message(form, '');
    form.dataset.id = trigger.dataset.inventoryOpen;
    const available = Number(trigger.dataset.available);
    quantity.min = String(-Math.min(1000000, Math.max(0, available)));
    one('[data-inventory-product]', inventoryDialog).textContent = trigger.dataset.productName + ' · 판매 가능 ' + available + '개';
    inventoryDialog.showModal();
  }));
  cancel.addEventListener('click', () => inventoryDialog.close());
  inventoryDialog.addEventListener('cancel', event => { if (save.disabled) event.preventDefault(); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (save.disabled) return;
    if (Number(quantity.value) === 0) {
      message(form, '0이 아닌 증감 수량을 입력하세요.', 'error');
      quantity.focus();
      return;
    }
    save.disabled = cancel.disabled = true;
    try {
      await request('/api/admin/shop/inventory/' + encodeURIComponent(form.dataset.id) + '/adjust', {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const url = new URL(location.href);
      url.search = '?view=history';
      location.assign(url);
    } catch (error) {
      message(form, error.message, 'error');
      save.disabled = cancel.disabled = false;
    }
  });
}
`;
