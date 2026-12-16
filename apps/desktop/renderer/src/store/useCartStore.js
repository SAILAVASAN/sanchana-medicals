import { create } from 'zustand';

export const useCartStore = create((set, get) => ({
  items: [],
  customerId: null,
  patientName: '',
  doctorName: '',
  supplyType: 'INTRA_STATE',
  priceMode: 'EXCLUSIVE',

  addItem: (medicine, batch) => {
    const items = get().items;
    const existingIdx = items.findIndex(
      (i) => i.medicineId === medicine.id && i.batchId === batch.id
    );
    if (existingIdx >= 0) {
      const updated = [...items];
      const current = updated[existingIdx];
      if (current.quantity < batch.stockQty) {
        updated[existingIdx] = { ...current, quantity: current.quantity + 1 };
      }
      set({ items: updated });
      return;
    }

    set({
      items: [
        ...items,
        {
          medicineId: medicine.id,
          name: medicine.name,
          hsnCode: medicine.hsnCode,
          gstRateBps: medicine.gstRateBps,
          batchId: batch.id,
          batchNo: batch.batchNo,
          expiryDate: batch.expiryDate,
          availableQty: batch.stockQty,
          mrpPaise: batch.mrpPaise,
          unitPricePaise: batch.sellingRatePaise,
          quantity: 1,
          discountPct: 0,
          discountPaise: 0,
        },
      ],
    });
  },

  updateQty: (medicineId, batchId, quantity) => {
    if (quantity <= 0) {
      set({
        items: get().items.filter(
          (i) => !(i.medicineId === medicineId && i.batchId === batchId)
        ),
      });
      return;
    }
    set({
      items: get().items.map((i) =>
        i.medicineId === medicineId && i.batchId === batchId
          ? (() => {
              const newQty = Math.min(quantity, i.availableQty);
              const pct = i.discountPct || 0;
              return {
                ...i,
                quantity: newQty,
                discountPaise: Math.round((newQty * i.unitPricePaise * pct) / 100),
              };
            })()
          : i
      ),
    });
  },

  updateDiscountPct: (medicineId, batchId, discountPct) => {
    const pct = Math.min(100, Math.max(0, Number(discountPct) || 0));
    set({
      items: get().items.map((i) =>
        i.medicineId === medicineId && i.batchId === batchId
          ? {
              ...i,
              discountPct: pct,
              discountPaise: Math.round((i.quantity * i.unitPricePaise * pct) / 100),
            }
          : i
      ),
    });
  },

  removeItem: (medicineId, batchId) => {
    set({
      items: get().items.filter(
        (i) => !(i.medicineId === medicineId && i.batchId === batchId)
      ),
    });
  },

  setField: (key, value) => set({ [key]: value }),

  clearCart: () =>
    set({
      items: [],
      customerId: null,
      patientName: '',
      doctorName: '',
    }),
}));
