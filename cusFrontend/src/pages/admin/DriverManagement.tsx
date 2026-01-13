import { useEffect, useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ACTIVE_STATUSES, COMPLETED_STATUSES, Driver, Order } from "@/types/farm";
import {
  assignOrder,
  createOrder,
  fetchDrivers,
  fetchOrders,
  unassignOrder,
} from "@/api/Farm/farmApi";
import {
  Loader2,
  RefreshCcw,
  Truck,
  Users,
  Activity,
  CheckCircle2,
  Search,
  ClipboardList,
  Plus,
} from "lucide-react";
import AdminDrivers from "../Farm/AdminDrivers";
import FarmOrderForm from "@/components/Farm/FarmOrderForm";

function formatDate(value?: string) {
  if (!value) return "-";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

const statusColor = (status: string) => {
  const s = status.toLowerCase();
  if (s === "assigned") return "outline" as const;
  if (ACTIVE_STATUSES.includes(status)) return "secondary" as const;
  if (COMPLETED_STATUSES.includes(status)) return "default" as const;
  if (s === "rejected") return "destructive" as const;
  return "secondary" as const;
};

export default function DriverManagement() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [orderBusy, setOrderBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [assignSelection, setAssignSelection] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [openCreate, setOpenCreate] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const [o, d] = await Promise.all([fetchOrders(), fetchDrivers()]);
        setOrders(o || []);
        setDrivers(d || []);
      } catch (e: any) {
        setError(e.message || "Failed to load driver data");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const stats = useMemo(() => {
    const assigned = orders.filter((o) => o.status === "ASSIGNED").length;
    const active = orders.filter((o) => ACTIVE_STATUSES.includes(o.status)).length;
    const completed = orders.filter((o) => COMPLETED_STATUSES.includes(o.status)).length;
    const driverActive = drivers.filter((d) => d.status === "ACTIVE").length;
    return {
      orders: orders.length,
      assigned,
      active,
      completed,
      drivers: drivers.length,
      driverActive,
    };
  }, [orders, drivers]);

  const filteredOrders = useMemo(() => {
    let list = [...orders];
    if (filter === "ASSIGNED") list = list.filter((o) => o.status === "ASSIGNED");
    if (filter === "ACTIVE") list = list.filter((o) => ACTIVE_STATUSES.includes(o.status));
    if (filter === "COMPLETED") list = list.filter((o) => COMPLETED_STATUSES.includes(o.status));
    if (search.trim()) {
      const k = search.trim().toLowerCase();
      list = list.filter((o) =>
        [o.name, o.pickup, o.delivery, o.assignedDriverName]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(k))
      );
    }
    return list;
  }, [orders, filter, search]);

  async function refreshOrders() {
    try {
      setLoading(true);
      const [o, d] = await Promise.all([fetchOrders(), fetchDrivers()]);
      setOrders(o || []);
      setDrivers(d || []);
    } catch (e: any) {
      setError(e.message || "Failed to refresh data");
    } finally {
      setLoading(false);
    }
  }

  async function handleAssign(orderId: string) {
    const driverCode = assignSelection[orderId] || drivers[0]?.driverCode;
    if (!driverCode) return alert("Select a driver to assign");
    try {
      setOrderBusy(orderId);
      await assignOrder(orderId, { driverCode });
      await refreshOrders();
    } catch (e: any) {
      alert(e.message || "Assignment failed");
    } finally {
      setOrderBusy(null);
    }
  }

  async function handleUnassign(orderId: string) {
    try {
      setOrderBusy(orderId);
      await unassignOrder(orderId);
      await refreshOrders();
    } catch (e: any) {
      alert(e.message || "Unassign failed");
    } finally {
      setOrderBusy(null);
    }
  }

  const driverOptions = drivers.map((d) => (
    <SelectItem key={d._id} value={d.driverCode}>
      {d.driverCode} - {d.name}
    </SelectItem>
  ));

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Driver Management</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Unified look & feel for fleet operations inside the admin dashboard.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="default" size="sm" className="gap-2" onClick={() => setOpenCreate(true)}>
            <Plus className="h-4 w-4" />
            Add Order
          </Button>
          <Button variant="outline" size="sm" onClick={refreshOrders} disabled={loading}>
            <RefreshCcw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.orders}</div>
            <p className="text-xs text-muted-foreground">Assigned {stats.assigned}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Active Orders</CardTitle>
            <Activity className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.active}</div>
            <p className="text-xs text-muted-foreground">In progress with drivers</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.completed}</div>
            <p className="text-xs text-muted-foreground">Delivered successfully</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Drivers</CardTitle>
            <Users className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.drivers}</div>
            <p className="text-xs text-muted-foreground">{stats.driverActive} active</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="orders" className="space-y-4">
        <TabsList>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="drivers">Drivers</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle>Orders</CardTitle>
                <CardDescription>Assign or unassign drivers with the admin look-and-feel.</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <Select value={filter} onValueChange={setFilter}>
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All statuses</SelectItem>
                      <SelectItem value="ASSIGNED">Assigned</SelectItem>
                      <SelectItem value="ACTIVE">Active</SelectItem>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="relative w-[200px]">
                  <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    placeholder="Search orders"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order</TableHead>
                      <TableHead>Weight / Price</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Driver</TableHead>
                      <TableHead>Updated</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                          <div className="flex items-center justify-center gap-2">
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Loading orders...
                          </div>
                        </TableCell>
                      </TableRow>
                    )}

                    {!loading && filteredOrders.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          No orders found
                        </TableCell>
                      </TableRow>
                    )}

                    {!loading && filteredOrders.map((order) => (
                      <TableRow key={order._id} className="align-top">
                        <TableCell>
                          <div className="font-semibold">{order.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {`${order.pickup} -> ${order.delivery}`}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-medium">{order.weight} kg</div>
                          <div className="text-xs text-muted-foreground">LKR {Number(order.price).toLocaleString()}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusColor(order.status)} className="uppercase tracking-tight">
                            {order.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {order.assignedDriverName ? (
                            <Badge variant="secondary" className="gap-2">
                              <Truck className="h-4 w-4" />
                              {order.assignedDriverName}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">Unassigned</span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDate(order.updatedAt || order.createdAt)}
                        </TableCell>
                        <TableCell className="space-y-2 text-right">
                          <Select
                            value={assignSelection[order._id] || ""}
                            onValueChange={(v) =>
                              setAssignSelection((prev) => ({ ...prev, [order._id]: v }))
                            }
                          >
                            <SelectTrigger className="w-[180px] ml-auto">
                              <SelectValue placeholder="Select driver" />
                            </SelectTrigger>
                            <SelectContent>{driverOptions}</SelectContent>
                          </Select>
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleAssign(order._id)}
                              disabled={orderBusy === order._id}
                            >
                              {orderBusy === order._id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                "Assign"
                              )}
                            </Button>
                            {order.assignedDriverName && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleUnassign(order._id)}
                                disabled={orderBusy === order._id}
                              >
                                Unassign
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="drivers">
          <Card>
            <CardHeader>
              <CardTitle>Drivers</CardTitle>
              <CardDescription>Same styling as the rest of the admin portal.</CardDescription>
            </CardHeader>
            <CardContent>
              <AdminDrivers />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={openCreate} onOpenChange={(v) => { if (!createBusy) setOpenCreate(v); }}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Add Order</DialogTitle>
            <DialogDescription>Create a new delivery order and assign later.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <FarmOrderForm
              onSubmit={async (payload) => {
                try {
                  setCreateBusy(true);
                  await createOrder(payload);
                  await refreshOrders();
                  setOpenCreate(false);
                } catch (e: any) {
                  alert(e.message || "Failed to create order");
                } finally {
                  setCreateBusy(false);
                }
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenCreate(false)} disabled={createBusy}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
