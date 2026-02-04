import MainLayout from '../components/MainLayout'
import { FileSignature, Sparkles, DownloadCloud, Send } from 'lucide-react'
import { useMemo, useState } from 'react'

const defaultLineItems = [
  {
    id: crypto.randomUUID(),
    description: 'Usage tier upgrade',
    qty: 25000,
    unit: 'API calls',
    price: 0.06,
    discount: 8,
  },
  {
    id: crypto.randomUUID(),
    description: 'Premium success plan',
    qty: 1,
    unit: 'package',
    price: 3600,
    discount: 0,
  },
]

const Quote = () => {
  const [lineItems] = useState(defaultLineItems)
  const totals = useMemo(() => {
    const subtotal = lineItems.reduce((sum, item) => sum + item.qty * item.price, 0)
    const discounts = lineItems.reduce((sum, item) => sum + (item.qty * item.price * item.discount) / 100, 0)
    const tax = (subtotal - discounts) * 0.18
    return {
      subtotal,
      discounts,
      tax,
      total: subtotal - discounts + tax,
    }
  }, [lineItems])

  // return (
  //   <MainLayout>
  //     <div className="space-y-8 text-white">
  //       <header className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/15 via-white/5 to-transparent p-7 shadow-[0_25px_80px_rgba(9,7,30,0.55)]">
  //         <p className="text-xs uppercase tracking-[0.4em] text-white/50">Quote workspace</p>
  //         <div className="mt-4 flex flex-wrap items-center justify-between gap-6">
  //           <div className="max-w-3xl space-y-2">
  //             <h1 className="text-3xl font-semibold">Compose enterprise-grade quotes</h1>
  //             <p className="text-sm text-white/70">
  //               Align pricing, discounts, and packaging in one place. Once ready, export or send quotes straight to customers with your
  //               branded templates.
  //             </p>
  //           </div>
  //           <div className="flex flex-wrap gap-3">
  //             <button className="flex items-center gap-2 rounded-2xl border border-white/20 px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10 transition">
  //               <Sparkles className="h-4 w-4" />
  //               Generate draft
  //             </button>
  //             <button className="flex items-center gap-2 rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-[#090415] hover:bg-white/90 transition">
  //               <Send className="h-4 w-4" />
  //               Send quote
  //             </button>
  //           </div>
  //         </div>
  //       </header>

  //       <section className="grid gap-6 lg:grid-cols-12">
  //         <div className="space-y-6 rounded-3xl border border-white/10 bg-[#090415]/70 p-6 shadow-[0_20px_60px_rgba(5,3,12,0.55)] lg:col-span-8">
  //           <div>
  //             <p className="text-xs uppercase tracking-[0.3em] text-white/50">Line items</p>
  //             <h2 className="text-xl font-semibold">Products & adjustments</h2>
  //           </div>
  //           <div className="overflow-hidden rounded-3xl border border-white/10">
  //             <div className="hidden grid-cols-12 gap-2 bg-white/5 px-4 py-3 text-xs uppercase tracking-[0.2em] text-white/50 lg:grid">
  //               <span className="col-span-5">Description</span>
  //               <span className="col-span-2 text-right">Qty</span>
  //               <span className="col-span-2 text-right">Price</span>
  //               <span className="col-span-1 text-right">Discount</span>
  //               <span className="col-span-2 text-right">Line total</span>
  //             </div>
  //             <div className="divide-y divide-white/5 bg-[#0d041d]/70">
  //               {lineItems.map((item) => {
  //                 const base = item.qty * item.price
  //                 const discountValue = (base * item.discount) / 100
  //                 const total = base - discountValue
  //                 return (
  //                   <div key={item.id} className="grid gap-4 px-4 py-4 text-sm lg:grid-cols-12 lg:items-center">
  //                     <div className="col-span-5">
  //                       <p className="font-semibold text-white/90">{item.description}</p>
  //                       <p className="text-white/50">{item.unit}</p>
  //                     </div>
  //                     <div className="col-span-2 text-right text-white/80">
  //                       {item.qty.toLocaleString()}
  //                     </div>
  //                     <div className="col-span-2 text-right text-white/80">${item.price.toFixed(2)}</div>
  //                     <div className="col-span-1 text-right text-emerald-300">-{item.discount}%</div>
  //                     <div className="col-span-2 text-right text-white font-semibold">${total.toFixed(2)}</div>
  //                   </div>
  //                 )
  //               })}
  //             </div>
  //           </div>
  //         </div>

  //         <div className="space-y-4 lg:col-span-4">
  //           <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
  //             <div className="flex items-center justify-between">
  //               <h3 className="text-lg font-semibold">Quote summary</h3>
  //               <FileSignature className="h-5 w-5 text-white/70" />
  //             </div>
  //             <div className="mt-5 space-y-3 text-sm text-white/70">
  //               <div className="flex justify-between"><span>Subtotal</span><span>${totals.subtotal.toFixed(2)}</span></div>
  //               <div className="flex justify-between text-emerald-300"><span>Discounts</span><span>- ${totals.discounts.toFixed(2)}</span></div>
  //               <div className="flex justify-between"><span>Tax (18%)</span><span>${totals.tax.toFixed(2)}</span></div>
  //               <div className="flex items-center justify-between border-t border-white/10 pt-4">
  //                 <div>
  //                   <p className="text-xs uppercase tracking-[0.3em] text-white/50">Estimated total</p>
  //                   <p className="text-sm text-white/60">USD</p>
  //                 </div>
  //                 <p className="text-3xl font-semibold text-white">${totals.total.toFixed(2)}</p>
  //               </div>
  //             </div>
  //           </div>

  //           <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
  //             <div className="flex items-center justify-between">
  //               <h3 className="text-lg font-semibold">Next actions</h3>
  //               <DownloadCloud className="h-5 w-5 text-white/70" />
  //             </div>
  //             <ul className="mt-4 space-y-3 text-sm text-white/70">
  //               <li className="flex items-center justify-between">
  //                 <span>Export PDF</span>
  //                 <button className="text-xs font-semibold text-white/90 underline underline-offset-4">Download</button>
  //               </li>
  //               <li className="flex items-center justify-between">
  //                 <span>Share with customer</span>
  //                 <button className="text-xs font-semibold text-white/90 underline underline-offset-4">Copy link</button>
  //               </li>
  //               <li className="flex items-center justify-between">
  //                 <span>Sync to CRM</span>
  //                 <button className="text-xs font-semibold text-white/90 underline underline-offset-4">Push</button>
  //               </li>
  //             </ul>
  //           </div>
  //         </div>
  //       </section>
  //     </div>
  //   </MainLayout>
  // )
}

export default Quote


