import prisma, { withDbTimeout } from '@/lib/prisma';
import { updateWorker } from '../../actions';
import Link from 'next/link';
import DynamicCompanySelectors from '@/components/DynamicCompanySelectors';
import SalaryFields from '../../new/SalaryFields';
import { notFound } from 'next/navigation';
import { getCachedCompanyHierarchy } from '@/lib/orgCache';
import { formatDateToInput } from '@/lib/formatDate';

export const dynamic = 'force-dynamic';

export default async function EditWorkerPage({ params }: { params: { id: string } }) {
  const [workerRes, companiesRes] = await Promise.allSettled([
    withDbTimeout(
      prisma.worker.findUnique({
        where: { id: params.id },
      }),
      6000,
      null
    ),
    getCachedCompanyHierarchy(),
  ]);

  const worker = workerRes.status === 'fulfilled' ? workerRes.value : null;

  if (!worker || worker.isDeleted) {
    return notFound();
  }

  const companies = companiesRes.status === 'fulfilled' ? companiesRes.value || [] : [];

  const updateAction = updateWorker.bind(null, worker.id);

  return (
    <div className="p-3 sm:p-6 lg:p-8 safe-pb max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Edit Employee</h1>
        <Link href="/workers" className="text-blue-600 hover:underline min-h-[44px] flex items-center font-bold text-sm">
          &larr; Back to Employees
        </Link>
      </div>

      <div className="glass-card bg-white/75 backdrop-blur-xl rounded-2xl shadow-glass p-4 sm:p-8 border border-white/60">
        <form action={updateAction} className="space-y-6" encType="multipart/form-data">
          {/* Basic Info */}
          <div>
            <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">Basic Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Employee ID *</label>
                <input type="text" name="workerId" defaultValue={worker.workerId} required className="w-full border rounded p-2 outline-none focus:border-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input type="text" name="name" defaultValue={worker.name} required className="w-full border rounded p-2 outline-none focus:border-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
                <select name="gender" defaultValue={worker.gender || ''} className="w-full border rounded p-2 outline-none focus:border-blue-500">
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group</label>
                <select name="bloodGroup" defaultValue={worker.bloodGroup || ''} className="w-full border rounded p-2 outline-none focus:border-blue-500">
                  <option value="">Select</option>
                  <option value="A+">A+</option><option value="A-">A-</option>
                  <option value="B+">B+</option><option value="B-">B-</option>
                  <option value="AB+">AB+</option><option value="AB-">AB-</option>
                  <option value="O+">O+</option><option value="O-">O-</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Religion</label>
                <select name="religion" defaultValue={worker.religion || ''} className="w-full border rounded p-2 outline-none focus:border-blue-500">
                  <option value="">Select</option>
                  <option value="Islam">Islam</option>
                  <option value="Hinduism">Hinduism</option>
                  <option value="Christianity">Christianity</option>
                  <option value="Buddhism">Buddhism</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">National ID (NID)</label>
                <input type="number" name="nationalId" defaultValue={worker.nationalId || ''} className="w-full border rounded p-2 outline-none focus:border-blue-500" />
              </div>
            </div>
          </div>

          {/* Files */}
          <div>
            <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">Documents</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Employee Photo</label>
                {worker.photoUrl && (
                  <div className="mb-2 flex items-center gap-3 p-2 bg-gray-50 rounded-lg border border-gray-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={worker.photoUrl} alt="Employee Photo" className="w-12 h-12 rounded-full object-cover border border-gray-300" />
                    <span className="text-xs text-green-700 font-semibold">✓ Saved Profile Photo</span>
                  </div>
                )}
                <input type="file" name="photo" accept="image/*" className="w-full border rounded p-2 outline-none focus:border-blue-500 text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Signature</label>
                {worker.signatureUrl && (
                  <div className="mb-2 flex items-center gap-3 p-2 bg-gray-50 rounded-lg border border-gray-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={worker.signatureUrl} alt="Employee Signature" className="h-10 max-w-[120px] object-contain border bg-white p-1 rounded" />
                    <span className="text-xs text-green-700 font-semibold">✓ Saved Signature</span>
                  </div>
                )}
                <input type="file" name="signature" accept="image/*" className="w-full border rounded p-2 outline-none focus:border-blue-500 text-sm" />
              </div>
            </div>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">Contact Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number</label>
                <input type="text" name="phone" defaultValue={worker.phone || ''} className="w-full border rounded p-2 outline-none focus:border-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Present Address</label>
                <textarea name="address" rows={2} defaultValue={worker.address || ''} className="w-full border rounded p-2 outline-none focus:border-blue-500"></textarea>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Permanent Address</label>
                <textarea name="permanentAddress" rows={2} defaultValue={worker.permanentAddress || ''} className="w-full border rounded p-2 outline-none focus:border-blue-500"></textarea>
              </div>
            </div>
          </div>

          {/* Job Details */}
          <div>
            <h3 className="text-lg font-bold text-gray-800 mb-4 border-b pb-2">Job Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <DynamicCompanySelectors 
                companies={companies as any} 
                initialCompanyId={worker.companyId}
                initialDepartmentId={worker.departmentId || ''}
                initialSectionId={worker.sectionId || ''}
                initialSubSectionId={worker.subSectionId || ''}
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Join Date</label>
                <input type="date" name="joinDate" className="w-full border rounded p-2 outline-none focus:border-blue-500" defaultValue={formatDateToInput(worker.joinDate)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Designation</label>
                <input type="text" name="designation" defaultValue={worker.designation || ''} className="w-full border rounded p-2 outline-none focus:border-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Grade</label>
                <select name="grade" defaultValue={worker.grade || ''} className="w-full border rounded p-2 outline-none focus:border-blue-500">
                  <option value="">Select Grade</option>
                  <option value="M">M</option>
                  <option value="S">S</option>
                </select>
              </div>
            </div>
          </div>

          {/* Salary Details */}
          <SalaryFields 
            initialGross={worker.grossSalary || ''}
            initialBasic={worker.basicSalary || ''}
            initialHouse={worker.houseRent || ''}
            initialConveyance={worker.conveyanceAllowance || ''}
            initialMedical={worker.medicalAllowance || ''}
          />

          <div className="pt-6">
            <button type="submit" className="bg-blue-600 text-white px-8 py-3 min-h-[44px] rounded-xl font-bold hover:bg-blue-700 transition w-full md:w-auto flex items-center justify-center">
              Update Employee Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
