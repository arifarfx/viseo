import { createRoute } from 'honox/factory';

export default createRoute(async (c) => {
  let orders: any[] = [];
  try {
    const { results } = await c.env.DB.prepare("SELECT * FROM orders ORDER BY created_at DESC").all();
    orders = results || [];
  } catch (e) {
    orders = [];
  }

  const formatIDR = (p: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(p || 0);

  return c.render(
    <div class="max-w-[1200px] mx-auto py-10 px-6">
      <div class="flex items-center justify-between mb-12 border-b border-neutral-100 pb-8">
        <div>
          <h1 class="text-3xl font-serif italic tracking-widest uppercase">Order Management</h1>
          <p class="text-[10px] text-neutral-400 uppercase tracking-[0.3em] mt-2">View and manage customer transactions</p>
        </div>
      </div>

      <div class="overflow-x-auto bg-white border border-neutral-100 shadow-sm">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-neutral-50 border-b border-neutral-200">
              <th class="py-5 px-6 text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400">Order ID</th>
              <th class="py-5 px-6 text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400">Date</th>
              <th class="py-5 px-6 text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400">Customer Details</th>
              <th class="py-5 px-6 text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400">Total</th>
              <th class="py-5 px-6 text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400">Status Action</th>
              <th class="py-5 px-6 text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400">Details</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={5} class="py-12 text-center text-[10px] uppercase tracking-widest text-neutral-400">No orders available.</td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr class="border-b border-neutral-100 hover:bg-neutral-50 transition">
                  <td class="py-5 px-6 text-[10px] font-mono tracking-widest uppercase text-neutral-600">{order.id}</td>
                  <td class="py-5 px-6 text-[10px] tracking-widest text-neutral-500">{new Date(order.created_at).toLocaleString('en-GB')}</td>
                  <td class="py-5 px-6">
                    <p class="text-[10px] font-bold uppercase tracking-widest">{order.customer_name}</p>
                    <p class="text-[9px] tracking-widest text-neutral-400 mt-1">{order.customer_email}</p>
                  </td>
                  <td class="py-5 px-6 text-[11px] font-bold italic tracking-widest">{formatIDR(order.total_amount)}</td>
                  <td class="py-5 px-6">
                    <select 
                      data-order-id={order.id}
                      class="order-status-select bg-transparent border border-neutral-300 text-[9px] font-bold uppercase tracking-widest py-2 px-3 outline-none focus:border-black cursor-pointer w-full text-center"
                    >
                      <option value="PENDING" selected={order.status === 'PENDING'}>PENDING</option>
                      <option value="PAID" selected={order.status === 'PAID'}>PAID</option>
                      <option value="SHIPPED" selected={order.status === 'SHIPPED'}>SHIPPED</option>
                      <option value="COMPLETED" selected={order.status === 'COMPLETED'}>COMPLETED</option>
                      <option value="CANCELLED" selected={order.status === 'CANCELLED'}>CANCELLED</option>
                    </select>
                  </td>
                  <td class="py-5 px-6">
                    <button 
                      onclick={`window.openOrderModal('${order.id}')`}
                      class="bg-black text-white px-4 py-2 text-[9px] font-bold uppercase tracking-widest hover:bg-neutral-800 transition"
                    >
                      View
                    </button>
                    {/* Data Order JSON Disimpan di Attribut untuk Diakses Modal Tanpa Fetch Tambahan jika Memungkinkan (Optional/Fallback) */}
                    <div id={`order-data-[${order.id}]`} class="hidden" 
                         data-shipping={order.shipping_address}
                         data-payment={order.payment_method}
                         data-tracking={order.tracking_number}
                    ></div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <script dangerouslySetInnerHTML={{ __html: `
        document.querySelectorAll('.order-status-select').forEach(select => {
          select.addEventListener('change', async (e) => {
            const orderId = e.target.getAttribute('data-order-id');
            const newStatus = e.target.value;
            
            const res = await fetch('/api/orders/update-status', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: orderId, status: newStatus })
            });
            
            if(res.ok) {
              alert('Status updated successfully');
            } else {
              alert('Failed to update status');
            }
          });
        });

        // ==========================================
        // MODAL JAVASCRIPT & RENDERING
        // ==========================================
        const formatIDR = (p) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(p || 0);

        window.openOrderModal = async (orderId) => {
          // Buat elemen modal jika belum ada
          let modal = document.getElementById('order-modal');
          if (!modal) {
            modal = document.createElement('div');
            modal.id = 'order-modal';
            modal.className = 'fixed inset-0 bg-black/50 z-50 flex items-center justify-center opacity-0 pointer-events-none transition-opacity duration-300 p-4';
            modal.innerHTML = \`
              <div class="bg-white w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl scale-95 transition-transform duration-300" id="order-modal-content">
                <div class="p-6 border-b flex justify-between items-center bg-neutral-50">
                  <div>
                    <h3 class="text-xl font-serif italic uppercase tracking-widest">Order Details</h3>
                    <p class="text-[10px] uppercase tracking-widest text-neutral-500 mt-1" id="modal-order-id"></p>
                  </div>
                  <button onclick="window.closeOrderModal()" class="text-neutral-400 hover:text-black transition">
                    <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                  </button>
                </div>
                
                <div class="flex-1 overflow-y-auto p-6 md:p-8 space-y-8" id="modal-order-body">
                  <div class="flex justify-center py-10"><div class="w-8 h-8 border-2 border-black border-t-transparent rounded-full animate-spin"></div></div>
                </div>
                
                <div class="p-6 border-t bg-neutral-50 flex justify-between items-center">
                  <div class="text-[9px] text-neutral-400 uppercase tracking-widest">Update tracking info to notify customer</div>
                  <div class="flex gap-4">
                    <button onclick="window.closeOrderModal()" class="px-6 py-3 border border-neutral-300 text-[10px] font-bold uppercase tracking-widest hover:bg-neutral-100 transition">Close</button>
                    <button id="modal-save-btn" onclick="window.updateOrderInfo('\${orderId}')" class="px-6 py-3 bg-black text-white text-[10px] font-bold uppercase tracking-widest hover:bg-neutral-800 transition">Save Changes</button>
                  </div>
                </div>
              </div>
            \`;
            document.body.appendChild(modal);
          }

          // Tampilkan Modal Loading
          modal.classList.remove('opacity-0', 'pointer-events-none');
          document.getElementById('order-modal-content').classList.remove('scale-95');
          document.getElementById('modal-order-id').innerText = '#' + orderId;
          document.getElementById('modal-order-body').innerHTML = '<div class="flex justify-center py-10"><div class="w-8 h-8 border-2 border-black border-t-transparent rounded-full animate-spin"></div></div>';

          // Baca Info Tambahan (Shipping, dll) dari atribut row fallback
          const dataEl = document.getElementById('order-data-[' + orderId + ']');
          let shippingHTML = '<span class="italic text-neutral-400 text-[10px]">No Data</span>';
          let paymentMethod = 'N/A';
          let trackingNum = 'N/A';

          if (dataEl) {
            // Gunakan regex untuk ubah newline jadi <br>
            const rawShipping = dataEl.getAttribute('data-shipping') || '';
            shippingHTML = rawShipping ? rawShipping.replace(/\\n/g, '<br/>') : shippingHTML;
            paymentMethod = dataEl.getAttribute('data-payment') || 'N/A';
            trackingNum = dataEl.getAttribute('data-tracking') || '-';
          }

          // Fetch Items via API
          try {
            const res = await fetch('/api/orders/' + orderId);
            if (!res.ok) throw new Error('API Error');
            const data = await res.json();
            
            // Render HTML
            let itemsHtml = \`
              <table class="w-full text-left">
                <thead class="border-b border-neutral-200">
                  <tr>
                    <th class="pb-3 text-[9px] font-bold uppercase tracking-widest text-neutral-400">Item</th>
                    <th class="pb-3 text-[9px] font-bold uppercase tracking-widest text-neutral-400 text-center">Qty</th>
                    <th class="pb-3 text-[9px] font-bold uppercase tracking-widest text-neutral-400 text-right">Price</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-neutral-100">
            \`;

            let subtotal = 0;
            if (data.items && data.items.length > 0) {
              data.items.forEach(item => {
                const itemTotal = item.price * item.quantity;
                subtotal += itemTotal;
                itemsHtml += \`
                  <tr>
                    <td class="py-4">
                      <div class="flex items-center gap-4">
                        <img src="\${item.product_image || '/placeholder.jpg'}" class="w-12 h-16 object-cover bg-neutral-100" />
                        <div>
                          <p class="text-[11px] font-bold uppercase tracking-widest line-clamp-1">\${item.product_name}</p>
                        </div>
                      </div>
                    </td>
                    <td class="py-4 text-center text-[11px] font-bold">\${item.quantity}</td>
                    <td class="py-4 text-right text-[11px] font-bold tracking-widest">\${formatIDR(itemTotal)}</td>
                  </tr>
                \`;
              });
            } else {
              itemsHtml += \`<tr><td colspan="3" class="py-6 text-center text-[10px] text-neutral-400 uppercase tracking-widest">No items found</td></tr>\`;
            }

            itemsHtml += \`
                </tbody>
                <tfoot>
                  <tr>
                    <td colspan="2" class="pt-6 text-right text-[10px] uppercase tracking-widest text-neutral-500">Total Amount</td>
                    <td class="pt-6 text-right text-sm font-bold tracking-widest text-black">\${formatIDR(subtotal)}</td>
                  </tr>
                </tfoot>
              </table>
            \`;

            const fullHtml = \`
              <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div class="md:col-span-2 space-y-6">
                  <div>
                    <h4 class="text-[10px] font-bold uppercase tracking-[0.3em] border-b pb-2 mb-4">Order Items</h4>
                    \${itemsHtml}
                  </div>
                </div>
                
                <div class="space-y-8 bg-neutral-50 p-6">
                  <div>
                    <h4 class="text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400 mb-3">Shipping Details</h4>
                    <p class="text-[11px] leading-loose tracking-widest">\${shippingHTML}</p>
                  </div>
                  
                  <div>
                    <h4 class="text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400 mb-3">Payment Info</h4>
                    <p class="text-[11px] uppercase tracking-widest font-bold">\${paymentMethod}</p>
                  </div>

                  <div class="pt-4 border-t border-neutral-200 space-y-4">
                    <h4 class="text-[9px] font-bold uppercase tracking-[0.3em] text-neutral-400">Order Management</h4>
                    <div>
                      <label class="text-[9px] uppercase tracking-widest text-neutral-500 block mb-1">Tracking Number</label>
                      <input type="text" id="modal-tracking-input" value="\${data.order?.tracking_number || ''}" class="w-full border border-neutral-300 p-2 text-[11px] outline-none focus:border-black font-mono" placeholder="e.g. RESI-12345" />
                    </div>
                    <div>
                      <label class="text-[9px] uppercase tracking-widest text-neutral-500 block mb-1">Admin Note / Order Info</label>
                      <textarea id="modal-info-input" rows="3" class="w-full border border-neutral-300 p-2 text-[11px] outline-none focus:border-black" placeholder="Internal notes, delivery instructions...">\${data.order?.order_info || ''}</textarea>
                    </div>
                  </div>
                </div>
              </div>
            \`;
            
            document.getElementById('modal-order-body').innerHTML = fullHtml;

          } catch (e) {
            document.getElementById('modal-order-body').innerHTML = '<div class="text-center py-10 text-red-500 text-[10px] uppercase font-bold tracking-widest">Failed to load order details</div>';
          }
        };

        window.closeOrderModal = () => {
          const modal = document.getElementById('order-modal');
          if (modal) {
            modal.classList.add('opacity-0', 'pointer-events-none');
            document.getElementById('order-modal-content').classList.add('scale-95');
          }
        };

        window.updateOrderInfo = async (orderId) => {
          const btn = document.getElementById('modal-save-btn');
          const tracking = document.getElementById('modal-tracking-input').value;
          const info = document.getElementById('modal-info-input').value;
          
          btn.innerText = 'SAVING...';
          btn.disabled = true;

          try {
            const res = await fetch('/api/orders/update-info', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: orderId, tracking_number: tracking, order_info: info })
            });

            if (res.ok) {
              alert('Tracking and Order Info saved!');
              // Update fallback UI attribut
              const dataEl = document.getElementById('order-data-[' + orderId + ']');
              if (dataEl) {
                dataEl.setAttribute('data-tracking', tracking);
              }
            } else {
              alert('Failed to save order info');
            }
          } catch(e) {
            alert('Error saving data');
          } finally {
            btn.innerText = 'Save Changes';
            btn.disabled = false;
          }
        };
      `}} />
    </div>,
    { title: 'Orders | Admin viseo' }
  );
});