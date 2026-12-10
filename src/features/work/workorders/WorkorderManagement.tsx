// src/features/work/workorders/WorkorderManagement.tsx
import { useState, useEffect, useMemo } from 'react';
import { useDebounce } from '@/hooks/useDebounce';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SEE_ALL_ROLES, VIEW_ONLY_STAFF_ROLES, hasRole } from '@/config/permissions';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Plus, Eye, Edit, Trash2, Loader2, Search } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Pagination } from '@/components/Pagination';
import { useWorkordersQuery, useDeleteWorkorder } from '@/hooks/workorder/useWorkorderQueries';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { PermissionGuard } from '@/components/PermissionGuard';
import { useTypedTranslation } from '@/hooks/useTypedTranslation';
import { useAuth } from '@/contexts/AuthContext';

const WorkorderManagement = () => {
  const { t } = useTypedTranslation('work');
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [workorderToDelete, setWorkorderToDelete] = useState<string | null>(null);

  const urlIsReviewed = searchParams.get('is_reviewed');

  // Filter and pagination state
  // searchValue is the applied search (set on Enter); searchDraft is what is typed in the box.
  const [searchValue, setSearchValue] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const debouncedSearch = searchValue; // already applied on Enter, so no extra wait

  // Fetch workorders — search sent to server, other filters applied client-side
  const {
    data = { count: 0, results: [] },
    isFetching,
    isError,
    refetch
  } = useWorkordersQuery({ search: debouncedSearch || undefined });

  // Delete workorder mutation using our custom hook
  const deleteWorkorderMutation = useDeleteWorkorder();

  const isFinanceUser = hasRole(VIEW_ONLY_STAFF_ROLES, user?.role);

  // Isolate records to the current user's assignments
  const userIsolatedResults = useMemo(() => {
    if (!user) return data.results || [];
    const roleUpper = (user.role || '').toUpperCase();
    if (hasRole(SEE_ALL_ROLES, roleUpper)) return data.results || [];
    const userId = Number(user.id);
    return (data.results || []).filter(wo => {
      // Five-stage work orders are already scoped by the server (team, named signer, contractor's own jobs).
      if ((wo as any).flow === 'five_stage') return true;
      // A Raise Payment bill's second approver sees it whatever their role (the server already scopes this).
      if (wo.final_approver === userId) return true;
      switch (roleUpper) {
        case 'REQUESTER': return wo.requester === userId;
        case 'REVIEWER': return wo.reviewers?.includes(userId);
        case 'APPROVER': return wo.approver === userId;
        default: return true;
      }
    });
  }, [data.results, user]);

  // Client-side filtering logic
  const filteredData = useMemo(() => {
    let results = [...userIsolatedResults];

    if (urlIsReviewed !== null) {
      const isReviewed = urlIsReviewed === 'true';
      results = results.filter(workorder => {
        const hasReviewers = (workorder.reviewers ?? []).length > 0;
        if (hasReviewers) {
          // Use the dedicated is_reviewed boolean — approval_status may stay 'Pending' after review
          return isReviewed ? workorder.is_reviewed === true : workorder.is_reviewed === false;
        }
        return !isReviewed;
      });
    }

    // Approval status filter
    if (statusFilter && statusFilter !== 'all') {
      results = results.filter(workorder => workorder.approval_status === statusFilter);
    }

    // Search: done by the server across all work orders (number, description, invoice, PO,
    // facility, category, payee/vendor), so the results are not filtered again here.

    // Type filter
    if (typeFilter && typeFilter !== 'all') {
      results = results.filter(workorder => workorder.type === typeFilter);
    }

    // Priority filter
    if (priorityFilter && priorityFilter !== 'all') {
      results = results.filter(workorder => workorder.priority === priorityFilter);
    }

    return results;
  }, [userIsolatedResults, searchValue, typeFilter, priorityFilter, statusFilter, urlIsReviewed]);

  // Client-side pagination
  const paginatedData = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return filteredData.slice(startIndex, endIndex);
  }, [filteredData, page, pageSize]);

  // Calculate total pages
  const totalWorkorders = filteredData.length;
  const totalPages = Math.max(1, Math.ceil(totalWorkorders / pageSize));

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [searchValue, typeFilter, priorityFilter, statusFilter]);

  // Event handlers
  const handleAddWorkorder = () => {
    navigate('/dashboard/work/orders/create');
  };

  const handleViewWorkorder = (slug: string) => {
    navigate(`/dashboard/work/orders/view/${slug}`);
  };

  const handleEditWorkorder = (slug: string) => {
    navigate(`/dashboard/work/orders/edit/${slug}`);
  };

  const handleDeleteWorkorder = (slug: string) => {
    setWorkorderToDelete(slug);
    setDeleteDialogOpen(true);
  };

  const confirmDeleteWorkorder = () => {
    if (workorderToDelete) {
      deleteWorkorderMutation.mutate(workorderToDelete, {
        onSuccess: () => {
          setDeleteDialogOpen(false);
          setWorkorderToDelete(null);
        }
      });
    }
  };

  // Handle search
  const handleSearch = (value: string) => {
    setSearchValue(value);
  };

  // Handle type filter
  const handleTypeFilterChange = (value: string) => {
    setTypeFilter(value);
  };

  // Handle priority filter
  const handlePriorityFilterChange = (value: string) => {
    setPriorityFilter(value);
  };

  // Handle status filter
  const handleStatusFilterChange = (value: string) => {
    setStatusFilter(value);
  };

  // Handle pagination
  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize);
    setPage(1); // Reset to first page when changing page size
  };

  const getTypeBadgeStyles = (type: string) => {
    switch (type) {
      case 'FROM-PPM':
        return "bg-purple-100 text-purple-800 hover:bg-purple-100";
      case 'FROM-WORK-REQUEST':
        return "bg-blue-100 text-blue-800 hover:bg-blue-100";
      case 'RAISE-PAYMENT':
        return "bg-orange-100 text-orange-800 hover:bg-orange-100";
      default:
        return "bg-gray-100 text-gray-800 hover:bg-gray-100";
    }
  };

  // Loading state
  if (isFetching) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">{t('workOrder.loading')}</p>
        </div>
      </div>
    );
  }

  // Error state
  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <div className="text-red-500 text-xl">{t('workOrder.error')}</div>
        <Button onClick={() => refetch()} variant="outline">
          {t('common:actions.tryAgain')}
        </Button>
      </div>
    );
  }

  return (
    <div className="py-8">
      {/* <Helmet>
        <title>Workorder Management</title>
      </Helmet> */}

      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">{t('workOrder.management')}</h1>
        {/* {(canEdit || isRequester) && (
          <Button onClick={handleAddWorkorder} className="bg-green-600 hover:bg-green-700">
          <Plus className="mr-2 h-4 w-4" /> Add Workorder
        </Button>
        )} */}
        {!isFinanceUser && (
          <PermissionGuard feature='work_order' permission='view'>
            <Button onClick={handleAddWorkorder} className="bg-green-600 hover:bg-green-700">
              <Plus className="mr-2 h-4 w-4" />
              {t('workOrder.add')}
            </Button>
          </PermissionGuard>
        )}
      </div>

      {/* Search and Filter Controls */}
      <div className="mb-6 space-y-4">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1">
            <div className="relative group">
              <div className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400 group-focus-within:text-green-500 transition-colors duration-200" />
              </div>
              <Input
                placeholder={t('workOrder.searchPlaceholder')}
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSearch(searchDraft.trim()); } }}
                title="Press Enter to search"
                enterKeyHint="search"
                className="pl-11 pr-36 h-11 rounded-xl border-gray-200 bg-white shadow-sm focus:border-green-500 focus:ring-2 focus:ring-green-100 transition-all duration-200 placeholder:text-gray-400"
              />
              <span className="absolute inset-y-0 right-9 hidden sm:flex items-center text-xs text-gray-400 pointer-events-none">
                Press Enter to search
              </span>
              {searchDraft && (
                <button
                  onClick={() => { setSearchDraft(''); handleSearch(''); }}
                  aria-label="Clear search"
                  className="absolute inset-y-0 right-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                  type="button"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <Select value={typeFilter} onValueChange={handleTypeFilterChange}>
            <SelectTrigger className="h-10 border-gray-300 focus:border-green-500 focus:ring-green-500">
              <SelectValue placeholder={t('common:filter.filterByType')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('common:filter.allTypes')}</SelectItem>
              <SelectItem value="FROM-PPM">{t('workOrder.types.fromPpm')}</SelectItem>
              <SelectItem value="FROM-WORK-REQUEST">{t('workOrder.types.fromWorkRequest')}</SelectItem>
              <SelectItem value="RAISE-PAYMENT">{t('workOrder.types.raisePayment')}</SelectItem>
            </SelectContent>
          </Select>

          <Select value={priorityFilter} onValueChange={handlePriorityFilterChange}>
            <SelectTrigger className="h-10 border-gray-300 focus:border-green-500 focus:ring-green-500">
              <SelectValue placeholder={t('common:filter.filterByPriority')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('common:filter.allPriorities')}</SelectItem>
              <SelectItem value="High">{t('workOrder.priority.high')}</SelectItem>
              <SelectItem value="Medium">{t('workOrder.priority.medium')}</SelectItem>
              <SelectItem value="Low">{t('workOrder.priority.low')}</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={handleStatusFilterChange}>
            <SelectTrigger className="h-10 border-gray-300 focus:border-green-500 focus:ring-green-500">
              <SelectValue placeholder={t('common:filter.filterByStatus')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('common:filter.allStatuses')}</SelectItem>
              <SelectItem value="Pending">{t('workOrder.status.pending')}</SelectItem>
              <SelectItem value="Reviewed">{t('workOrder.status.reviewed')}</SelectItem>
              <SelectItem value="Approved">{t('workOrder.status.approved')}</SelectItem>
              <SelectItem value="Reviewer Rejected">{t('workOrder.status.reviewerRejected')}</SelectItem>
              <SelectItem value="Approver Rejected">{t('workOrder.status.approverRejected')}</SelectItem>
              {/* Raise Payment, approver-first route */}
              <SelectItem value="Approver Approved">Approver Approved</SelectItem>
              <SelectItem value="Awaiting Final Approval">Awaiting Final Approval</SelectItem>
              <SelectItem value="Final Approver Rejected">Final Approver Rejected</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            onClick={() => {
              setSearchValue('');
              setSearchDraft('');
              setTypeFilter('all');
              setPriorityFilter('all');
              setStatusFilter('all');
            }}
            className="h-10 border-gray-300 hover:bg-gray-50"
          >
            {t('common:actions.clearFilters')}
          </Button>
        </div>
      </div>

      {/* Workorders Table */}
      <Card className="w-full shadow-sm">
        <div className="bg-white rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-green-50 border-green-100">
                <TableHead className="font-semibold text-green-800">{t('workOrder.columns.number')}</TableHead>
                <TableHead className="font-semibold text-green-800">{t('workOrder.columns.type')}</TableHead>
                <TableHead className="font-semibold text-green-800">{t('workOrder.columns.category')}</TableHead>
                <TableHead className="font-semibold text-green-800">{t('workOrder.columns.facility')}</TableHead>
                <TableHead className="font-semibold text-green-800">{t('workOrder.columns.asset')}</TableHead>
                <TableHead className="font-semibold text-green-800">{t('workOrder.columns.cost')}</TableHead>
                <TableHead className="font-semibold text-green-800">{t('workOrder.columns.poNumber')}</TableHead>
                <TableHead className="font-semibold text-green-800">{t('workOrder.columns.dueStatus')}</TableHead>
                <TableHead className="font-semibold text-green-800">{t('workOrder.columns.status')}</TableHead>
                <TableHead className="font-semibold text-green-800 text-right">{t('workOrder.columns.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="h-24 text-center text-gray-500">
                    <div className="flex flex-col items-center gap-2">
                      <div className="text-lg font-medium">{t('workOrder.noItems')}</div>
                      <div className="text-sm">{t('workOrder.noItemsHint')}</div>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                paginatedData.map((workorder) => (
                  <TableRow key={workorder.id} className="border-b border-gray-100 hover:bg-green-25">
                    <TableCell className="font-medium text-green-800">
                      #{workorder.work_order_number}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={getTypeBadgeStyles(workorder.type)}>
                        {workorder.type === 'FROM-PPM' ? t('workOrder.types.fromPpm') :
                          workorder.type === 'FROM-WORK-REQUEST' ? t('workOrder.types.fromWorkRequest') :
                            workorder.type === 'RAISE-PAYMENT' ? t('workOrder.types.raisePayment') : workorder.type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-sm">{workorder.category_detail?.name || t('workOrder.na')}</span>
                        {workorder.subcategory_detail?.name && (
                          <span className="text-xs text-gray-500">{workorder.subcategory_detail.name}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-sm">{workorder.facility_detail?.name || t('workOrder.na')}</span>
                        {workorder.facility_detail?.code && (
                          <span className="text-xs text-gray-500">{t('workOrder.facilityCode', { code: workorder.facility_detail.code })}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium text-sm">{workorder.asset_detail?.asset_name || t('workOrder.na')}</span>
                        {workorder.asset_detail?.asset_type && (
                          <span className="text-xs text-gray-500">{workorder.asset_detail.asset_type}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span>{workorder?.currency}</span>
                        {workorder?.cost}
                      </div>
                    </TableCell>
                    <TableCell>
                      {workorder.source_work_request_detail?.po_number ? (
                        <div className="flex flex-col gap-0.5">
                          <span className="font-medium text-sm text-gray-800">
                            {workorder.source_work_request_detail.po_number}
                          </span>
                          {workorder.source_work_request_detail.po_document && (
                            <a
                              href={workorder.source_work_request_detail.po_document}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-green-600 underline"
                            >
                              {t('workOrder.viewPo')}
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="text-sm text-gray-400">{t('workOrder.na')}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {/* <Badge variant="outline" className={getPriorityBadgeStyles(workorder.priority)}>
                        {workorder.priority}
                      </Badge> */}
                      <div>{workorder?.due_status}</div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          workorder.approval_status === 'Approved'
                            ? "bg-green-100 text-green-800 border-green-200"
                            : workorder.approval_status === 'Reviewed' || workorder.approval_status === 'Approver Approved'
                            ? "bg-blue-100 text-blue-800 border-blue-200"
                            : workorder.approval_status === 'Awaiting Final Approval'
                            ? "bg-amber-100 text-amber-800 border-amber-200"
                            : workorder.approval_status.includes('Rejected')
                            ? "bg-red-100 text-red-800 border-red-200"
                            : "bg-yellow-100 text-yellow-800 border-yellow-200"
                        }
                      >
                        {workorder.approval_status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end">
                        <PermissionGuard feature='work_order' permission='view'>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleViewWorkorder(String(workorder.slug))}
                            className="h-8 w-8"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </PermissionGuard>
                        <PermissionGuard feature='work_order' permission='edit'>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEditWorkorder(String(workorder.slug))}
                            className="h-8 w-8"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </PermissionGuard>
                        <PermissionGuard feature='work_order' permission='edit'>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteWorkorder(String(workorder.slug))}
                            className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </PermissionGuard>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {/* Pagination */}
          {totalWorkorders > 0 && (
            <div className="p-4 border-t">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={totalWorkorders}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
              />
            </div>
          )}
        </div>
      </Card>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('common:confirmation.areYouSure')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('workOrder.deleteMessage')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('workOrder.delete.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteWorkorder}
              disabled={deleteWorkorderMutation.isPending}
              className="bg-red-500 hover:bg-red-600"
            >
              {deleteWorkorderMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('common:status.deleting')}
                </>
              ) : (
                t('workOrder.delete.confirm')
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default WorkorderManagement;