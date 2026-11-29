import prisma, { withDbTimeout } from '@/lib/prisma';
import Link from 'next/link';
import { formatDate, calculateServiceAge, getPayrollCycleDays } from '@/lib/formatDate';
import PrintButton from './PrintButton';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function SettlementPrintPage({ params }: { params: { id: string } }) {
  const settlement = await withDbTimeout(
    prisma.settlement.findUnique({
      where: { id: params.id },
      include: {
        worker: {
          select: {
            id: true,
            name: true,
            workerId: true,
            grade: true,
            designation: true,
            joinDate: true,
            company: { select: { name: true } },
            department: { select: { name: true } },
            section: { select: { name: true } },
            subSection: { select: { name: true } },
          },
        },
      },
    }),
    6000,
    null
  );

  if (!settlement) return notFound();
  const w = settlement.worker;
  const payrollCycle = settlement.lastWorkingDay ? getPayrollCycleDays(settlement.lastWorkingDay) : null;

  return (
    <div className="p-3 sm:p-6 lg:p-8 safe-pb max-w-5xl mx-auto print:p-0 print:max-w-full">
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          @page { size: A4 portrait; margin: 15mm; }
          body { -webkit-print-color-adjust: exact; }
        }
      `}} />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 print:hidden">
        <Link href="/settlements" prefetch={true} className="text-blue-600 hover:underline min-h-[44px] flex items-center font-bold text-sm">
          &larr; Back to Settlements
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href={`/settlements/${settlement.id}/edit`}
            prefetch={true}
            className="bg-gray-100 hover:bg-gray-200 text-gray-800 px-4 py-2 min-h-[44px] flex items-center rounded-xl font-bold text-xs sm:text-sm transition"
          >
            Edit Form
          </Link>
          <PrintButton />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm p-4 sm:p-10 border border-gray-200 print:shadow-none print:border-none print:p-0 print:text-[14px] overflow-x-auto custom-scrollbar touch-scroll">
        
        {/* Header */}
        <div className="flex items-center justify-between mb-8 print:mb-4">
          <div className="w-1/4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="MEP Logo" className="h-16 print:h-12 object-contain" />
          </div>
          <div className="w-1/2 text-center">
            <h1 className="text-2xl print:text-xl font-bold uppercase">{w?.company?.name || 'MOHAMMADI ELECTRIC WIRES & MULTI PRODUCTS (MEP) LTD.'}</h1>
            <h2 className="text-lg print:text-base font-bold underline mt-2 inline-block">
              {settlement.settlementType === 'TERMINATION' ? 'Termination Benefits' : 'Resign Benefits'}
            </h2>
          </div>
          <div className="w-1/4 text-right">
            <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
              settlement.status === 'APPROVED' ? 'bg-green-100 text-green-800 border border-green-300' :
              settlement.status === 'PAID' ? 'bg-blue-100 text-blue-800 border border-blue-300' :
              'bg-yellow-100 text-yellow-800 border border-yellow-300'
            }`}>
              {settlement.status}
            </span>
          </div>
        </div>

        {/* Worker Info Block */}
        <div className="grid grid-cols-2 gap-x-12 gap-y-3 mb-8 print:mb-4 text-[15px] print:text-[13px]">
          {/* Row 1 */}
          <div className="flex"><strong className="w-44 print:w-36">Name :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{w?.name || ''}</span></div>
          <div className="flex"><strong className="w-44 print:w-36">Grade :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{w?.grade || ''}</span></div>

          {/* Row 2 */}
          <div className="flex"><strong className="w-44 print:w-36">ID :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{w?.workerId || ''}</span></div>
          <div className="flex"><strong className="w-44 print:w-36">Department :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{w?.department?.name || ''}</span></div>
          
          {/* Row 3 */}
          <div className="flex"><strong className="w-44 print:w-36">Designation :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{w?.designation || ''}</span></div>
          <div className="flex"><strong className="w-44 print:w-36">Section :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{w?.section?.name || ''}</span></div>
          
          {/* Row 4 */}
          <div className="flex"><strong className="w-44 print:w-36">Join Date :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{w?.joinDate ? formatDate(w.joinDate) : ''}</span></div>
          <div className="flex"><strong className="w-44 print:w-36">Sub-Section :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{w?.subSection?.name || ''}</span></div>
          
          {/* Row 5 */}
          <div className="flex">
            <strong className="w-44 print:w-36">
              {settlement.settlementType === 'TERMINATION' ? 'Notice / Termination Date :' : 'Resign Apply Date :'}
            </strong> 
            <span className="border-b border-dashed border-gray-400 flex-1">{formatDate(settlement.resignApplyDate)}</span>
          </div>
          <div className="flex"><strong className="w-44 print:w-36">Basic Salary :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{settlement.basicSalary || 0}</span></div>
          
          {/* Row 6 */}
          <div className="flex"><strong className="w-44 print:w-36">Last Working Day :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{formatDate(settlement.lastWorkingDay)}</span></div>
          <div className="flex"><strong className="w-44 print:w-36">House Rent :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{settlement.houseRent || 0}</span></div>
          
          <div className="flex">
            <strong className="w-44 print:w-36">Service Age :</strong>
            <span className="border-b border-dashed border-gray-400 flex-1">
              {settlement.serviceAge && settlement.serviceAge !== 'Invalid Date'
                ? settlement.serviceAge
                : (w?.joinDate && settlement.lastWorkingDay ? calculateServiceAge(w.joinDate, settlement.lastWorkingDay).text : '')}
            </span>
          </div>
          <div className="flex"><strong className="w-44 print:w-36">Medical Allowance :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{settlement.medicalAllowance || 0}</span></div>
          
          {/* Row 8 */}
          <div className="flex"><strong className="w-44 print:w-36">Gross Salary :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{settlement.grossSalary || 0}</span></div>
          <div className="flex"><strong className="w-44 print:w-36">Conveyance Allowance :</strong> <span className="border-b border-dashed border-gray-400 flex-1">{settlement.conveyanceAllowance || 0}</span></div>
        </div>

        {/* Leave & Work Day Info Block */}
        <div className="flex justify-between items-end border-b border-black mb-3 print:mb-2 pb-1">
          <h3 className="font-bold">Leave & work day info</h3>
          {payrollCycle && (
            <span className="text-xs font-semibold text-gray-700">
              Salary Month: {payrollCycle.monthName} {payrollCycle.cycleYear} ({formatDate(payrollCycle.cycleStart)} to {formatDate(payrollCycle.cycleEnd)})
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-x-12 gap-y-3 mb-8 print:mb-4 text-[15px] print:text-[13px]">
          <div className="flex"><strong className="w-64 print:w-48">Total Earn Leave :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.totalEarnLeaveDays || 0}</span> <span className="ml-2 w-16">Days</span></div>
          <div className="flex"><strong className="w-64 print:w-48">Total Late/ & Early Time :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.totalLateEarlyMinutes || 0}</span> <span className="ml-2 w-16">Minutes</span></div>
          
          <div className="flex"><strong className="w-64 print:w-48">Current month working days {payrollCycle ? `(${payrollCycle.monthName})` : ''} :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.currentMonthWorkingDays || 0}</span> <span className="ml-2 w-16">Days</span></div>
          <div className="flex"><strong className="w-64 print:w-48">Absent Days :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.absentDays || 0}</span> <span className="ml-2 w-16">Days</span></div>

          {((settlement.extraDutyDays && settlement.extraDutyDays > 0) || (w?.grade?.trim().toUpperCase() === 'M' && !(settlement.otHours && settlement.otHours > 0))) ? (
            <div className="flex"><strong className="w-64 print:w-48">Extra Duty Days :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.extraDutyDays || 0}</span> <span className="ml-2 w-16">{(settlement.extraDutyDays || 0) === 1 ? 'Day' : 'Days'}</span></div>
          ) : (
            <div className="flex"><strong className="w-64 print:w-48">OT Hour :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.otHours || 0}</span> <span className="ml-2 w-16">{(settlement.otHours || 0) === 1 ? 'Hour' : 'Hours'}</span></div>
          )}

          {settlement.settlementType !== 'TERMINATION' ? (() => {
            let noticePeriodDue = 0;
            if (settlement.resignApplyDate && settlement.lastWorkingDay) {
              const rDate = new Date(settlement.resignApplyDate);
              const lDate = new Date(settlement.lastWorkingDay);
              if (!isNaN(rDate.getTime()) && !isNaN(lDate.getTime())) {
                const diffDays = Math.floor((lDate.getTime() - rDate.getTime()) / (1000 * 60 * 60 * 24));
                const shortfall = 60 - diffDays;
                if (shortfall > 0) noticePeriodDue = shortfall;
              }
            }
            return (
              <div className="flex"><strong className="w-64 print:w-48">Notice Period Due :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{noticePeriodDue > 0 ? noticePeriodDue : ''}</span> <span className="ml-2 w-16">{noticePeriodDue > 0 ? 'Days' : ''}</span></div>
            );
          })() : <div className="flex"></div>}
        </div>

        {/* Pay calculation info */}
        <h3 className="font-bold border-b border-black mb-3 print:mb-2 pb-1">Pay calculation info</h3>
        <div className="grid grid-cols-2 gap-x-12 gap-y-3 mb-4 print:mb-2 text-[15px] print:text-[13px]">
          <div className="flex"><strong className="w-64 print:w-48 text-left">Service benefit amount :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.serviceBenefitAmount || 0}</span> <span className="ml-2 w-12">Taka</span></div>
          {settlement.settlementType === 'TERMINATION' ? (
            <div className="flex">
              <strong className="w-64 print:w-48 text-left">Termination Benefit :</strong> 
              <span className="border-b border-dashed border-gray-400 flex-1 text-center">
                {settlement.terminationBenefit != null ? settlement.terminationBenefit : Math.round(4 * (settlement.basicSalary || 0))}
              </span> 
              <span className="ml-2 w-12">Taka</span>
            </div>
          ) : (
            <div className="flex"><strong className="w-64 print:w-48 text-left">Deduct Money (Act of 2006, sec 27) :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.deductMoneyAct2006 || 0}</span> <span className="ml-2 w-12">Taka</span></div>
          )}
          
          <div className="flex"><strong className="w-64 print:w-48 text-left">Current month work day pay {payrollCycle ? `(${payrollCycle.monthName})` : ''} :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.currentMonthWorkDayPay || 0}</span> <span className="ml-2 w-12">Taka</span></div>
          <div className="flex"><strong className="w-64 print:w-48 text-left">Absent Deduction :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.absentDeduction || 0}</span> <span className="ml-2 w-12">Taka</span></div>
          
          <div className="flex">
            <strong className="w-64 print:w-48 text-left">
              {settlement.otHours && settlement.otHours > 0
                ? `Extra Duty / OT (${settlement.otHours} ${settlement.otHours === 1 ? 'Hour' : 'Hours'}) :`
                : settlement.extraDutyDays && settlement.extraDutyDays > 0
                ? `Extra Duty / OT (${settlement.extraDutyDays} ${settlement.extraDutyDays === 1 ? 'Day' : 'Days'}) :`
                : 'Extra Duty/OT :'}
            </strong> 
            <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.extraDutyOTPay || 0}</span> 
            <span className="ml-2 w-12">Taka</span>
          </div>
          <div className="flex"><strong className="w-64 print:w-48 text-left">Deduct from Late/ & Early Minutes :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.lateEarlyDeduction || 0}</span> <span className="ml-2 w-12">Taka</span></div>
          
          <div className="flex"><strong className="w-64 print:w-48 text-left">Earn leave pay :</strong> <span className="border-b border-dashed border-gray-400 flex-1 text-center">{settlement.earnLeavePay || 0}</span> <span className="ml-2 w-12">Taka</span></div>
          <div className="flex"></div>

          <div className="flex border-t border-black pt-2 print:pt-1 font-bold"><strong className="w-64 print:w-48 text-left">Sub total :</strong> <span className="flex-1 text-center">{settlement.payableSubTotal || 0}</span> <span className="ml-2 w-12">Taka</span></div>
          <div className="flex border-t border-black pt-2 print:pt-1 font-bold"><strong className="w-64 print:w-48 text-left">Sub total :</strong> <span className="flex-1 text-center">{settlement.deductionSubTotal || 0}</span> <span className="ml-2 w-12">Taka</span></div>
        </div>

        <div className="flex font-bold text-[16px] print:text-[14px] my-6 print:my-4">
          <strong className="w-64 print:w-48 text-left">Total Pay Amount :</strong> 
          <span className="flex-1 text-left">{settlement.totalPayAmount || 0} Taka</span>
        </div>

        <div className="flex font-bold text-[15px] print:text-[14px] mb-6 print:mb-4">
          <strong className="w-40 print:w-32 text-left">Amount in Word :</strong> 
          <span className="border-b border-dashed border-gray-400 flex-1 px-2">{settlement.amountInWords || ''}</span>
        </div>

        <div className="flex font-bold text-[15px] print:text-[14px] mb-8 print:mb-6">
          <strong className="w-40 print:w-32 text-left">Bank Acc. No. :</strong> 
          <span className="border-b border-dashed border-gray-400 flex-1 px-2 min-h-[24px] inline-block">{settlement.bankAccNo || ''}</span>
        </div>

        <div className="mt-16 print:mt-10 flex justify-start mb-8 print:mb-4">
          <div className="text-center font-bold text-[15px] print:text-[14px]">
            <div className="border-t border-dashed border-gray-500 w-80 print:w-64 pt-2">
              Payment Receiver Signature with Date
            </div>
          </div>
        </div>

        {/* Signatures */}
        <div className="grid grid-cols-4 gap-8 print:gap-4 mt-24 print:mt-16 text-center font-bold text-sm print:text-xs">
          <div className="border-t border-black pt-2">Prepared By</div>
          <div className="border-t border-black pt-2">Audit By</div>
          <div className="border-t border-black pt-2 px-2 leading-tight">Sr. Deputy Manager (HR & Admin)</div>
          <div className="border-t border-black pt-2">Approved By</div>
        </div>

      </div>
    </div>
  );
}

