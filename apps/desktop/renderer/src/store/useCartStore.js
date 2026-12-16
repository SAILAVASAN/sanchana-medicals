import { create } from 'zustand';

export function parsePackUnits(packSize) {
  if (!packSize) return 1;
  const match = String(packSize).match(/^(\d+)\s*(tab|tablet|tablets|cap|capsule|capsules)/i);
  return match ? Math.max(1, Number(match[1])) : 1;
}

export const useCartStore = create((set, get) => ({
  items: [],
  customerId: null,
  patientName: '',
  patientAgeGender: '',
  doctorName: '',
  showCustomerOnInvoice: true,
  supplyType: 'INTRA_STATE',
  priceMode: 'EXCLUSIVE',

  addItem: (medicine, batch, isLoose = false) => {
    const unitsPerPack = parsePackUnits(medicine.packSize);
    const useLoose = Boolean(isLoose) && unitsPerPack > 1;
    const unitPricePaise = useLoose
      ? Math.round(batch.sellingRatePaise / unitsPerPack)
      : batch.sellingRatePaise;
    const availableQty = useLoose
      ? batch.stockQty * unitsPerPack + (batch.looseUnits || 0)
      : batch.stockQty;

    const items = get().items;
    const existingIdx = items.findIndex(
      (i) => i.medicineId === medicine.id && i.batchId === batch.id && Boolean(i.isLoose) === useLoose
    );
    if (existingIdx >= 0) {
      const updated = [...items];
      const current = updated[existingIdx];
      if (current.quantity < availableQty) {
        const newQty = current.quantity + 1;
        const pct = current.discountPct || 0;
        updated[existingIdx] = {
          ...current,
          quantity: newQty,
          discountPaise: Math.round((newQty * current.unitPricePaise * pct) / 100),
        };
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
          availableQty,
          isLoose: useLoose,
          unitsPerPack,
          mrpPaise: useLoose ? Math.round(batch.mrpPaise / unitsPerPack) : batch.mrpPaise,
          unitPricePaise,
          quantity: 1,
          discountPct: 0,
          discountPaise: 0,
        },
      ],
    });
  },

  updateQty: (medicineId, batchId, isLoose, quantity) => {
    if (quantity <= 0) {
      set({
        items: get().items.filter(
          (i) => !(i.medicineId === medicineId && i.batchId === batchId && Boolean(i.isLoose) === Boolean(isLoose))
        ),
      });
      return;
    }
    set({
      items: get().items.map((i) =>
        i.medicineId === medicineId && i.batchId === batchId && Boolean(i.isLoose) === Boolean(isLoose)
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

  updateDiscountPct: (medicineId, batchId, isLoose, discountPct) => {
    const pct = Math.min(100, Math.max(0, Number(discountPct) || 0));
    set({
      items: get().items.map((i) =>
        i.medicineId === medicineId && i.batchId === batchId && Boolean(i.isLoose) === Boolean(isLoose)
          ? {
              ...i,
              discountPct: pct,
              discountPaise: Math.round((i.quantity * i.unitPricePaise * pct) / 100),
            }
          : i
      ),
    });
  },

  removeItem: (medicineId, batchId, isLoose) => {
    set({
      items: get().items.filter(
        (i) => !(i.medicineId === medicineId && i.batchId === batchId && Boolean(i.isLoose) === Boolean(isLoose))
      ),
    });
  },

  setField: (key, value) => set({ [key]: value }),

  clearCart: () =>
    set({
      items: [],
      customerId: null,
      patientName: '',
      patientAgeGender: '',
      doctorName: '',
    }),
}));
