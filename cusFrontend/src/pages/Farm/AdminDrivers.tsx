import { useEffect, useState, useMemo } from "react";
import { Plus, Pencil, Trash2, Search, Car, Key } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
    fetchDrivers,
    createDriver,
    updateDriver,
    deleteDriver,
} from "../../api/Farm/farmApi";
import { Driver } from "../../types/farm";

export default function AdminDrivers() {
    const [drivers, setDrivers] = useState<Driver[]>([]);
    const [q, setQ] = useState("");
    const [loading, setLoading] = useState(false);

    const [open, setOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState({
        name: "",
        phone: "",
        licenseNumber: "",
        vehicleType: "",
        vehicleNumber: "",
        vehicleMaxCapacityKg: "",
        password: "",
        status: "ACTIVE"
    });

    const load = async () => {
        setLoading(true);
        try {
            const data = await fetchDrivers();
            setDrivers(data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { load(); }, []);

    const filtered = useMemo(() => {
        const k = q.trim().toLowerCase();
        if (!k) return drivers;
        return drivers.filter(d =>
            [d.name, d.driverCode, d.phone, d.licenseNumber, d.vehicleNumber].filter(Boolean).some(v => String(v).toLowerCase().includes(k))
        );
    }, [drivers, q]);

    const startCreate = () => {
        setEditingId(null);
        setForm({
            name: "",
            phone: "",
            licenseNumber: "",
            vehicleType: "",
            vehicleNumber: "",
            vehicleMaxCapacityKg: "",
            password: "",
            status: "ACTIVE"
        });
        setOpen(true);
    };

    const startEdit = (d: Driver) => {
        setEditingId(d._id);
        const primaryVehicle = d.vehicles?.find(v => v.isPrimary) || d.vehicles?.[0];

        setForm({
            name: d.name,
            phone: d.phone,
            licenseNumber: d.licenseNumber,
            vehicleType: primaryVehicle?.type || d.vehicleType || "",
            vehicleNumber: primaryVehicle?.number || d.vehicleNumber || "",
            vehicleMaxCapacityKg: primaryVehicle?.maxCapacityKg?.toString() || "",
            password: "", // Don't preload password
            status: d.status || "ACTIVE"
        });
        setOpen(true);
    };

    const save = async () => {
        try {
            const payload: any = {
                name: form.name,
                phone: form.phone,
                licenseNumber: form.licenseNumber,
                vehicleType: form.vehicleType,
                vehicleNumber: form.vehicleNumber,
                status: form.status
            };

            if (form.vehicleNumber && form.vehicleMaxCapacityKg) {
                payload.vehicleMaxCapacityKg = Number(form.vehicleMaxCapacityKg);
            }

            if (form.password) {
                payload.password = form.password;
            }

            if (editingId) {
                await updateDriver(editingId, payload);
            } else {
                if (!form.password) return alert("Password is required for new drivers");
                await createDriver(payload);
            }
            setOpen(false);
            load();
        } catch (e: any) {
            alert(e.message || "Save failed");
        }
    };

    const del = async (id: string) => {
        if (!confirm("Are you sure you want to delete this driver?")) return;
        try {
            await deleteDriver(id);
            load();
        } catch (e: any) {
            alert(e.message || "Delete failed");
        }
    };

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0">
                    <div>
                        <CardTitle>Driver Management</CardTitle>
                        <CardDescription>Manage your delivery fleet ({drivers.length} drivers)</CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="relative">
                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-8 w-64"
                                placeholder="Search drivers..."
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                            />
                        </div>
                        <Button onClick={startCreate} className="bg-primary hover:bg-primary/90">
                            <Plus className="h-4 w-4 mr-2" />Add Driver
                        </Button>
                        <Button variant="outline" onClick={load}>Refresh</Button>
                    </div>
                </CardHeader>

                <CardContent>
                    <div className="rounded-md border">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50">
                                <tr className="text-left border-b">
                                    <th className="py-3 px-4 font-medium">Code</th>
                                    <th className="py-3 px-4 font-medium">Name</th>
                                    <th className="py-3 px-4 font-medium">Phone</th>
                                    <th className="py-3 px-4 font-medium">License / Vehicle</th>
                                    <th className="py-3 px-4 font-medium">Status</th>
                                    <th className="py-3 px-4 text-right font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading && (
                                    <tr><td className="py-8 text-center text-muted-foreground" colSpan={6}>Loading...</td></tr>
                                )}
                                {!loading && filtered.length === 0 && (
                                    <tr><td className="py-8 text-center text-muted-foreground" colSpan={6}>No drivers found</td></tr>
                                )}
                                {filtered.map((d) => (
                                    <tr key={d._id} className="border-b last:border-b-0 hover:bg-muted/50 transition-colors">
                                        <td className="py-3 px-4 font-mono text-xs">{d.driverCode}</td>
                                        <td className="py-3 px-4 font-medium">{d.name}</td>
                                        <td className="py-3 px-4">{d.phone}</td>
                                        <td className="py-3 px-4">
                                            <div className="flex flex-col gap-1">
                                                <span className="text-xs text-muted-foreground">Lic: {d.licenseNumber}</span>
                                                {(d.vehicleNumber || (d.vehicles && d.vehicles.length > 0)) && (
                                                    <Badge variant="outline" className="w-fit font-normal">
                                                        <Car className="w-3 h-3 mr-1" />
                                                        {d.vehicleNumber || d.vehicles?.[0]?.number}
                                                    </Badge>
                                                )}
                                            </div>
                                        </td>
                                        <td className="py-3 px-4">
                                            <Badge variant={d.status === 'ACTIVE' ? "default" : "secondary"}>
                                                {d.status}
                                            </Badge>
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            <div className="flex justify-end gap-2">
                                                <Button variant="ghost" size="icon" onClick={() => startEdit(d)}>
                                                    <Pencil className="h-4 w-4" />
                                                </Button>
                                                <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => del(d._id)}>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>{editingId ? "Edit Driver" : "Add New Driver"}</DialogTitle>
                        <DialogDescription>
                            {editingId ? "Update driver details and vehicle assignment." : "Create a new driver account for the fleet."}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="name">Full Name</Label>
                                <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Driver Name" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="phone">Phone Number</Label>
                                <Input id="phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="07xxxxxxxx" maxLength={10} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="license">License Number</Label>
                                <Input id="license" value={form.licenseNumber} onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })} placeholder="License No." />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="status">Status</Label>
                                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ACTIVE">Active</SelectItem>
                                        <SelectItem value="INACTIVE">Inactive</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="rounded-lg border p-4 space-y-4 bg-muted/20">
                                <h4 className="font-medium flex items-center gap-2"><Car className="w-4 h-4" /> Vehicle Details</h4>
                                <div className="space-y-2">
                                    <Label htmlFor="vType">Vehicle Type</Label>
                                    <Input id="vType" value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value })} placeholder="Lorry, Van, etc." />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="vNum">Vehicle Number</Label>
                                    <Input id="vNum" value={form.vehicleNumber} onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })} placeholder="ABC-1234" />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="vCap">Max Capacity (kg)</Label>
                                    <Input id="vCap" type="number" value={form.vehicleMaxCapacityKg} onChange={(e) => setForm({ ...form, vehicleMaxCapacityKg: e.target.value })} placeholder="3500" />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password">
                                    {editingId ? "Reset Password (Optional)" : "Password"}
                                </Label>
                                <div className="relative">
                                    <Key className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="password"
                                        type="password"
                                        className="pl-8"
                                        value={form.password}
                                        onChange={(e) => setForm({ ...form, password: e.target.value })}
                                        placeholder={editingId ? "Leave blank to keep current" : "Set login password"}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                        <Button onClick={save}>{editingId ? "Save Changes" : "Create Driver"}</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
