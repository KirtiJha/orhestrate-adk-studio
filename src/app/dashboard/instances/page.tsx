"use client";

import { Plus, Server, Trash2, Settings, ExternalLink } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useInstanceStore } from "@/lib/store";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function InstancesPage() {
  const { instances, activeInstanceId, setActiveInstance, removeInstance } =
    useInstanceStore();

  const handleSetActive = (id: string) => {
    setActiveInstance(id);
  };

  const handleDelete = (id: string) => {
    removeInstance(id);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Instances</h1>
          <p className="text-muted-foreground mt-2">
            Manage your Orchestrate environment connections
          </p>
        </div>
        <Link href="/dashboard/instances/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Instance
          </Button>
        </Link>
      </div>

      {/* CLI Reference */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">CLI Equivalent</CardTitle>
        </CardHeader>
        <CardContent>
          <code className="text-sm bg-muted p-2 rounded block">
            orchestrate env list && orchestrate env activate &lt;name&gt;
          </code>
        </CardContent>
      </Card>

      {/* Instances Grid */}
      {instances.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Server className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              No Instances Configured
            </h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Connect to an IBM watsonx Orchestrate instance to start managing
              your agents, tools, and toolkits from this dashboard.
            </p>
            <Link href="/dashboard/instances/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Your First Instance
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {instances.map((instance) => (
            <Card
              key={instance.id}
              className={
                activeInstanceId === instance.id
                  ? "border-primary ring-1 ring-primary"
                  : ""
              }
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Server className="h-5 w-5" />
                    <CardTitle className="text-lg">{instance.name}</CardTitle>
                  </div>
                  <Badge
                    variant={
                      activeInstanceId === instance.id ? "default" : "secondary"
                    }
                  >
                    {activeInstanceId === instance.id ? "Active" : "Inactive"}
                  </Badge>
                </div>
                <CardDescription className="truncate">
                  {instance.apiEndpoint}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2 text-sm">
                  <Badge variant="outline" className="capitalize">
                    {instance.environment}
                  </Badge>
                  <span className="text-muted-foreground">
                    Added {new Date(instance.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {activeInstanceId !== instance.id && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleSetActive(instance.id)}
                    >
                      Set Active
                    </Button>
                  )}
                  <Button variant="ghost" size="icon">
                    <Settings className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => window.open(instance.apiEndpoint, "_blank")}
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Instance?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will remove the instance &quot;{instance.name}
                          &quot; from your dashboard. This action cannot be
                          undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => handleDelete(instance.id)}
                          className="bg-red-600 hover:bg-red-700"
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
