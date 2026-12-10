// src/features/asset/paymentitems/PaymentitemManagement.tsx
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDebounce } from '@/hooks/useDebounce';
import { useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Plus, Eye, Edit, Trash2, Loader2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { SearchFilter } from '@/components/SearchFilter';
import { Pagination } from '@/components/Pagination';
import { usePaymentitemsQuery, useDeletePaymentitem } from '@/hooks/paymentitem/usePaymentitemQueries';
import { Paymentitem } from '@/types/paymentitem';
import { PaymentitemQueryParams } from '@/services/paymentitemsApi';
import { Badge } from '@/components/ui/badge';
import { useFeatureAccess } from '@/hooks/useFeatureAccess';
import { PermissionGuard } from '@/components/PermissionGuard';
import { useTypedTranslation } from '@/hooks/useTypedTranslation';
import { useServerSearch } from '@/hooks/crud/useServerSearch';

const PaymentitemManagement = () => {
  const { t } = useTypedTranslation('work');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [paymentitemToDelete, setPaymentitemToDelete] = useState<string | null>(null);
  
  // Filter and pagination state
  const [searchValue, setSearchValue] = useState('');
  // const [facilityFilter, setFacilityFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const debouncedSearch = useDebounce(searchValue, 400);

  const {canEdit} = useFeatureAccess('requisition')

  // Fetch paymentitems — search sent to server, client applies remaining filters
  const {
    data = { count: 0, results: [] },
    isFetching,
    isError,
    refetch
  } = usePaymentitemsQuery({ search: debouncedSearch || undefined });

  // Delete paymentitem mutation using our custom hook
  const deletePaymentitemMutation = useDeletePaymentitem();

  // Client-side filtering logic
  // While searching: matches across ALL records (not just the first page), from the server.
  const searchHits = useServerSearch<any>('work/api/payment-items/', searchValue);
  const filteredData = useMemo(() => {
    let results = [...((searchHits ?? data.results) || [])];
    
    // Search filter
    // Search: done by the server across all records (searchHits).
        
    return results;
  }, [searchHits, data.results, searchValue]);
  
  // Client-side pagination
  const paginatedData = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return filteredData.slice(startIndex, endIndex);
  }, [filteredData, page, pageSize]);
  
  // Calculate total pages
  const totalPaymentitems = filteredData.length;
  const totalPages = Math.max(1, Math.ceil(totalPaymentitems / pageSize));
  
  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [searchValue]);

  // Event handlers
  const handleAddPaymentitem = () => {
    navigate('/dashboard/work/payment-items/create');
  };

  const handleViewPaymentitem = (id: string) => {
    navigate(`/dashboard/work/payment-items/view/${id}`);
  };

  const handleEditPaymentitem = (id: string) => {
    navigate(`/dashboard/work/payment-items/edit/${id}`);
  };

  const handleDeletePaymentitem = (id: string) => {
    setPaymentitemToDelete(id);
    setDeleteDialogOpen(true);
  };

  const confirmDeletePaymentitem = () => {
    if (paymentitemToDelete) {
      deletePaymentitemMutation.mutate(paymentitemToDelete, {
        onSuccess: () => {
          setDeleteDialogOpen(false);
          setPaymentitemToDelete(null);
        }
      });
    }
  };

  // Handle search
  const handleSearch = (value: string) => {
    setSearchValue(value);
  };

  // Handle pagination
  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize);
    setPage(1); // Reset to first page when changing page size
  };

  // Loading state
  if (isFetching) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">{t('paymentItem.loading')}</p>
        </div>
      </div>
    );
  }

  // Error state
  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <div className="text-red-500 text-xl">{t('paymentItem.error')}</div>
        <Button onClick={() => refetch()} variant="outline">
          {t('common:actions.tryAgain')}
        </Button>
      </div>
    );
  }

  return (
    <div className="py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">{t('paymentItem.management')}</h1>
        {canEdit && (
          <Button onClick={handleAddPaymentitem}>
          <Plus className="mr-2 h-4 w-4" /> {t('paymentItem.add')}
        </Button>
        )}
      </div>

      {/* Search and Filter Controls */}
      <div className="mb-6">
        <SearchFilter 
          onSearch={handleSearch}
          placeholder={t('paymentItem.searchPlaceholder')}
          initialSearchValue={searchValue}
        />
      </div>

      {/* Paymentitems Table */}
      <Card className="w-full shadow-sm">
        <div className="bg-white rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="font-medium text-gray-600">Item Name</TableHead>
                <TableHead className="font-medium text-gray-600">Amount</TableHead>
                <TableHead className="font-medium text-gray-600">Description</TableHead>
                <TableHead className="font-medium text-gray-600">Work Order</TableHead>
                <TableHead className="font-medium text-gray-600 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    {t('paymentItem.noItems')}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedData.map((paymentitem) => (
                  <TableRow key={paymentitem.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <TableCell className="font-semibold">{paymentitem.item_name}</TableCell>
                    <TableCell>${parseFloat(paymentitem.amount).toFixed(2)}</TableCell>
                    <TableCell>
                      <div className="max-w-md truncate">
                        {paymentitem.description}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-gray-100 text-gray-800 hover:bg-gray-100">
                        WO-{paymentitem.work_order}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end">
                        <PermissionGuard feature='requisition' permission='view'>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleViewPaymentitem(String(paymentitem.id))}
                          className="h-8 w-8"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        </PermissionGuard>
                        <PermissionGuard feature='requisition' permission='edit'>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleEditPaymentitem(String(paymentitem.id))}
                          className="h-8 w-8"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        </PermissionGuard>
                        <PermissionGuard feature='requisition' permission='edit'>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleDeletePaymentitem(String(paymentitem.id))}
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
          {totalPaymentitems > 0 && (
            <div className="p-4 border-t">
              <Pagination
                currentPage={page}
                totalPages={totalPages}
                pageSize={pageSize}
                totalItems={totalPaymentitems}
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
              {t('paymentItem.deleteMessage')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDeletePaymentitem}
              disabled={deletePaymentitemMutation.isPending}
              className="bg-red-500 hover:bg-red-600"
            >
              {deletePaymentitemMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('common:status.deleting')}
                </>
              ) : (
                t('common:actions.delete')
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PaymentitemManagement;