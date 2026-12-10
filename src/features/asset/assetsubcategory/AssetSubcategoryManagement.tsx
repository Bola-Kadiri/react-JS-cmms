import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Plus, Eye, Edit, Trash2, Loader2, Search, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { useAssetSubcategoriesQuery, useDeleteAssetSubcategory, assetSubcategoryKeys } from '@/hooks/assetsubcategory/useAssetSubcategoryQueries';
import { assetCategoryKeys } from '@/hooks/assetcategory/useAssetCategoryQueries';
import { categoryKeys } from '@/hooks/category/useCategoryQueries';
import BulkUploadDialog from '@/components/BulkUploadDialog';
import { useDebounce } from '@/hooks/useDebounce';
import { AssetSubcategory } from '@/types/assetsubcategory';
import { toast } from 'sonner';
import { useTypedTranslation } from '@/hooks/useTypedTranslation';
import SuperAdminOnly from '@/components/SuperAdminOnly';

// Type definitions for sorting
type SortField = 'code' | 'name' | 'type' | 'asset_category' | 'is_active';
type SortDirection = 'asc' | 'desc';

interface AssetSubcategoryManagementProps {
  className?: string;
}

const AssetSubcategoryManagement: React.FC<AssetSubcategoryManagementProps> = ({ className }) => {
  const { t } = useTypedTranslation('assets');
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // The search is applied when the user presses Enter.
  const [appliedSearch, setAppliedSearch] = useState('');
  const debouncedSearchTerm = appliedSearch;
  const { data, isLoading, error } = useAssetSubcategoriesQuery();
  const deleteMutation = useDeleteAssetSubcategory();

  // Process and filter data
  const filteredData = useMemo(() => {
    if (!data?.results) return [];

    let filtered = data.results;

    // Apply search filter
    if (debouncedSearchTerm) {
      filtered = filtered.filter(
        (item) =>
          item.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase()) ||
          item.code.toLowerCase().includes(debouncedSearchTerm.toLowerCase())
      );
    }

    // Apply active status filter
    if (activeFilter !== 'all') {
      const isActive = activeFilter === 'active';
      filtered = filtered.filter(item => item.is_active === isActive);
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: string | number | boolean;
      let bValue: string | number | boolean;

      switch (sortField) {
        case 'code':
          aValue = a.code;
          bValue = b.code;
          break;
        case 'name':
          aValue = a.name;
          bValue = b.name;
          break;
        case 'type':
          aValue = a.type;
          bValue = b.type;
          break;
        case 'asset_category':
          aValue = a.asset_category_detail?.name || '';
          bValue = b.asset_category_detail?.name || '';
          break;
        case 'is_active':
          aValue = a.is_active;
          bValue = b.is_active;
          break;
        default:
          aValue = a.name;
          bValue = b.name;
      }

      if (typeof aValue === 'string' && typeof bValue === 'string') {
        return sortDirection === 'asc'
          ? aValue.localeCompare(bValue)
          : bValue.localeCompare(aValue);
      }

      if (typeof aValue === 'boolean' && typeof bValue === 'boolean') {
        return sortDirection === 'asc'
          ? (aValue === bValue ? 0 : aValue ? 1 : -1)
          : (aValue === bValue ? 0 : aValue ? -1 : 1);
      }

      return sortDirection === 'asc'
        ? (aValue < bValue ? -1 : aValue > bValue ? 1 : 0)
        : (aValue > bValue ? -1 : aValue < bValue ? 1 : 0);
    });

    return filtered;
  }, [data?.results, debouncedSearchTerm, activeFilter, sortField, sortDirection]);

  // Paginate data
  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return filteredData.slice(startIndex, endIndex);
  }, [filteredData, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredData.length / pageSize);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-4 w-4" />;
    }
    return sortDirection === 'asc' ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />;
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id);
      setDeleteId(null);
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  const handleView = (id: string) => {
    navigate(`/dashboard/asset/inventory-reference/asset-subcategories/${id}`);
  };

  const handleEdit = (id: string) => {
    navigate(`/dashboard/asset/inventory-reference/asset-subcategories/${id}/edit`);
  };

  const handleCreate = () => {
    navigate('/dashboard/asset/inventory-reference/asset-subcategories/new');
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-500 mb-2">{t('assetSubcategory.error')}</p>
          <Button onClick={() => window.location.reload()}>{t('assetSubcategory.retry')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-6 ${className}`}>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t('assetSubcategory.management')}</h1>
        <div className="flex items-center gap-2">
          {/* Super Admin only (the dialog hides itself for other roles). */}
          <BulkUploadDialog
            title="Bulk Upload Categories & Subcategories"
            description="One row per subcategory, e.g. PHCN/Power Payment → EKEDC. Set is_known_cost to yes for bill categories used by Raise Payment. Existing categories are matched by code and never renamed."
            baseUrl="/asset_inventory/api/asset-subcategories"
            templateFilename="categories_template.csv"
            refreshKeys={[assetSubcategoryKeys.all, assetCategoryKeys.all, categoryKeys.all]}
          />
          <SuperAdminOnly>
            <Button onClick={handleCreate} className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              {t('assetSubcategory.addButton')}
            </Button>
          </SuperAdminOnly>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('assetSubcategory.listTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Search and Filter Controls */}
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder={t('assetSubcategory.searchPlaceholder')}
                value={searchTerm}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setAppliedSearch(searchTerm.trim()); } }}
                title="Press Enter to search"
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={activeFilter} onValueChange={setActiveFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder={t('assetSubcategory.filterPlaceholder')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('assetSubcategory.statusOptions.all')}</SelectItem>
                <SelectItem value="active">{t('assetSubcategory.statusOptions.active')}</SelectItem>
                <SelectItem value="inactive">{t('assetSubcategory.statusOptions.inactive')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Table */}
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead
                    className="cursor-pointer hover:bg-gray-50 select-none"
                    onClick={() => handleSort('code')}
                  >
                    <div className="flex items-center gap-2">
                      {t('assetSubcategory.columns.code')}
                      {getSortIcon('code')}
                    </div>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer hover:bg-gray-50 select-none"
                    onClick={() => handleSort('name')}
                  >
                    <div className="flex items-center gap-2">
                      {t('assetSubcategory.columns.name')}
                      {getSortIcon('name')}
                    </div>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer hover:bg-gray-50 select-none"
                    onClick={() => handleSort('type')}
                  >
                    <div className="flex items-center gap-2">
                      {t('assetSubcategory.columns.type')}
                      {getSortIcon('type')}
                    </div>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer hover:bg-gray-50 select-none"
                    onClick={() => handleSort('asset_category')}
                  >
                    <div className="flex items-center gap-2">
                      {t('assetSubcategory.columns.assetCategory')}
                      {getSortIcon('asset_category')}
                    </div>
                  </TableHead>
                  <TableHead
                    className="cursor-pointer hover:bg-gray-50 select-none"
                    onClick={() => handleSort('is_active')}
                  >
                    <div className="flex items-center gap-2">
                      {t('assetSubcategory.columns.status')}
                      {getSortIcon('is_active')}
                    </div>
                  </TableHead>
                  <TableHead className="text-right">{t('assetSubcategory.columns.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <div className="text-gray-500">
                        {debouncedSearchTerm || activeFilter !== 'all'
                          ? t('assetSubcategory.noItemsFiltered')
                          : t('assetSubcategory.noItems')}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedData.map((item: AssetSubcategory) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.code}</TableCell>
                      <TableCell>{item.name}</TableCell>
                      <TableCell>{item.type}</TableCell>
                      <TableCell>{item.asset_category_detail?.name || '-'}</TableCell>
                      <TableCell>
                        <Badge variant={item.is_active ? 'default' : 'secondary'}>
                          {item.is_active ? t('assetSubcategory.badge.active') : t('assetSubcategory.badge.inactive')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleView(item.id.toString())}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <SuperAdminOnly>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(item.id.toString())}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setDeleteId(item.id.toString())}
                                >
                                  <Trash2 className="h-4 w-4 text-red-500" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>{t('common:confirmation.areYouSure')}</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    {t('assetSubcategory.delete.description', { name: item.name })}
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>{t('common:actions.cancel')}</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleDelete(item.id.toString())}
                                    className="bg-red-500 hover:bg-red-600"
                                  >
                                    {t('assetSubcategory.delete.confirm')}
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </SuperAdminOnly>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6">
              <div className="text-sm text-gray-500">
                {t('assetSubcategory.pagination.showing', {
                  from: (currentPage - 1) * pageSize + 1,
                  to: Math.min(currentPage * pageSize, filteredData.length),
                  total: filteredData.length,
                })}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                >
                  {t('assetSubcategory.pagination.previous')}
                </Button>
                <span className="text-sm">
                  {t('assetSubcategory.pagination.page', { page: currentPage, pages: totalPages })}
                </span>
                <Button
                  variant="outline"
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                >
                  {t('assetSubcategory.pagination.next')}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AssetSubcategoryManagement;
