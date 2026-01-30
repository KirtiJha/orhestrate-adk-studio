"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Eye, EyeOff, HelpCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useInstanceStore, useDashboardStore } from "@/lib/store";
import { toast } from "sonner";
import type { InstanceConfig } from "@/types/orchestrate";

type DeploymentType = 'local' | 'ibm_cloud' | 'aws' | 'cpd';
type AuthType = 'local' | 'ibm_iam' | 'mcsp' | 'cpd';

interface FormData {
  name: string;
  apiEndpoint: string;
  apiKey: string;
  deploymentType: DeploymentType;
  entitlementKey: string;
}

export default function NewInstancePage() {
  const router = useRouter();
  const { addInstance, instances } = useInstanceStore();
  const { invalidateAllCaches } = useDashboardStore();
  const [isLoading, setIsLoading] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showEntitlementKey, setShowEntitlementKey] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    name: "",
    apiEndpoint: "",
    apiKey: "",
    deploymentType: "local",
    entitlementKey: "",
  });
  const [errors, setErrors] = useState<Partial<FormData>>({});

  const validateForm = (): boolean => {
    const newErrors: Partial<FormData> = {};

    if (!formData.name.trim()) {
      newErrors.name = "Instance name is required";
    } else if (instances.some((i) => i.name === formData.name.trim())) {
      newErrors.name = "An instance with this name already exists";
    }

    if (!formData.apiEndpoint.trim()) {
      newErrors.apiEndpoint = "API endpoint is required";
    } else {
      try {
        new URL(formData.apiEndpoint);
      } catch {
        newErrors.apiEndpoint = "Please enter a valid URL";
      }
    }

    if (!formData.apiKey.trim()) {
      // API key is optional for local deployment
      if (formData.deploymentType !== "local") {
        newErrors.apiKey = "API key is required";
      }
    }

    // Entitlement key required for CPD deployments
    if (formData.deploymentType === "cpd" && !formData.entitlementKey.trim()) {
      newErrors.entitlementKey = "Entitlement key is required for CPD deployments";
    }

    // API key not required for local deployment
    if (formData.deploymentType !== "local" && !formData.apiKey.trim()) {
      newErrors.apiKey = "API key is required for cloud deployments";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      // TODO: Add actual API validation here
      // For now, simulate a connection test
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Infer authentication type from deployment type
      const getAuthType = (deployment: DeploymentType): AuthType => {
        switch (deployment) {
          case 'local': return 'local';
          case 'ibm_cloud': return 'ibm_iam';
          case 'aws': return 'mcsp';
          case 'cpd': return 'cpd';
          default: return 'local';
        }
      };

      const config: InstanceConfig = {
        name: formData.name.trim(),
        apiEndpoint: formData.apiEndpoint.trim() || 'http://localhost:8080',
        apiKey: formData.apiKey.trim(),
        deploymentType: formData.deploymentType,
        authenticationType: getAuthType(formData.deploymentType),
        entitlementKey: formData.entitlementKey.trim() || undefined,
      };

      addInstance(config);
      invalidateAllCaches(); // Clear any cached data when adding new instance
      toast.success("Instance added successfully", {
        description: `Connected to ${config.name}`,
      });
      router.push("/dashboard/instances");
    } catch (error) {
      toast.error("Failed to connect", {
        description:
          error instanceof Error
            ? error.message
            : "Please check your credentials",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/dashboard/instances">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Add Instance</h1>
          <p className="text-muted-foreground mt-1">
            Connect to an IBM watsonx Orchestrate environment
          </p>
        </div>
      </div>

      {/* CLI Reference */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">CLI Equivalent</CardTitle>
        </CardHeader>
        <CardContent>
          <code className="text-sm bg-muted p-2 rounded block whitespace-pre-wrap">
            orchestrate env add &lt;name&gt; --api-endpoint &lt;url&gt;
            --api-key &lt;key&gt;
          </code>
        </CardContent>
      </Card>

      {/* Form */}
      <Card>
        <CardHeader>
          <CardTitle>Instance Details</CardTitle>
          <CardDescription>
            Enter the connection details for your Orchestrate instance. You can
            find these in your Orchestrate settings or from your administrator.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Instance Name */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Label htmlFor="name">Instance Name</Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="max-w-xs">
                      A friendly name to identify this instance in the
                      dashboard. Example: &quot;Production&quot;, &quot;Dev
                      Environment&quot;
                    </p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <Input
                id="name"
                placeholder="My Orchestrate Instance"
                value={formData.name}
                onChange={(e) => handleInputChange("name", e.target.value)}
                className={errors.name ? "border-red-500" : ""}
              />
              {errors.name && (
                <p className="text-sm text-red-500">{errors.name}</p>
              )}
            </div>

            {/* Deployment Type */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Label htmlFor="deploymentType">Deployment Type</Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="max-w-xs">
                      Select how your Orchestrate instance is deployed.
                      Local uses Developer Edition on localhost.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <Select
                value={formData.deploymentType}
                onValueChange={(value: DeploymentType) =>
                  handleInputChange("deploymentType", value)
                }
              >
                <SelectTrigger id="deploymentType">
                  <SelectValue placeholder="Select deployment type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="local">Local (Developer Edition)</SelectItem>
                  <SelectItem value="ibm_cloud">IBM Cloud</SelectItem>
                  <SelectItem value="aws">AWS</SelectItem>
                  <SelectItem value="cpd">Cloud Pak for Data (CPD)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* API Endpoint - show different default based on deployment type */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Label htmlFor="apiEndpoint">
                  {formData.deploymentType === 'local' ? 'Server URL' : 'Service Instance URL'}
                </Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="max-w-xs">
                      {formData.deploymentType === 'local' 
                        ? 'URL of your local Developer Edition server. Default: http://localhost:8080'
                        : 'The service instance URL from your Orchestrate settings → API details tab.'}
                    </p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <Input
                id="apiEndpoint"
                placeholder={formData.deploymentType === 'local' 
                  ? "http://localhost:8080" 
                  : "https://api.watsonx-orchestrate.ibm.com"}
                value={formData.apiEndpoint}
                onChange={(e) =>
                  handleInputChange("apiEndpoint", e.target.value)
                }
                className={errors.apiEndpoint ? "border-red-500" : ""}
              />
              {errors.apiEndpoint && (
                <p className="text-sm text-red-500">{errors.apiEndpoint}</p>
              )}
            </div>

            {/* API Key - optional for local */}
            {formData.deploymentType !== 'local' && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Label htmlFor="apiKey">API Key</Label>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="max-w-xs">
                        Your Orchestrate API key from Settings → API details → Generate API key.
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <div className="relative">
                  <Input
                    id="apiKey"
                    type={showApiKey ? "text" : "password"}
                    placeholder="Enter your API key"
                    value={formData.apiKey}
                    onChange={(e) => handleInputChange("apiKey", e.target.value)}
                    className={errors.apiKey ? "border-red-500 pr-10" : "pr-10"}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() => setShowApiKey(!showApiKey)}
                  >
                    {showApiKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                {errors.apiKey && (
                  <p className="text-sm text-red-500">{errors.apiKey}</p>
                )}
              </div>
            )}

            {/* Entitlement Key (for CPD) */}
            {formData.deploymentType === "cpd" && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Label htmlFor="entitlementKey">Entitlement Key</Label>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="max-w-xs">
                        Your IBM entitlement key for Cloud Pak for Data. 
                        Get this from My IBM &gt; Container software library.
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <div className="relative">
                  <Input
                    id="entitlementKey"
                    type={showEntitlementKey ? "text" : "password"}
                    placeholder="Enter your entitlement key"
                    value={formData.entitlementKey}
                    onChange={(e) => handleInputChange("entitlementKey", e.target.value)}
                    className={errors.entitlementKey ? "border-red-500 pr-10" : "pr-10"}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3"
                    onClick={() => setShowEntitlementKey(!showEntitlementKey)}
                  >
                    {showEntitlementKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                {errors.entitlementKey && (
                  <p className="text-sm text-red-500">{errors.entitlementKey}</p>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-4 pt-4">
              <Button type="submit" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isLoading ? "Connecting..." : "Add Instance"}
              </Button>
              <Link href="/dashboard/instances">
                <Button variant="outline">Cancel</Button>
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Help Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Need Help?</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            <strong>Finding your API Endpoint:</strong> Log in to your
            Orchestrate instance and navigate to Settings → API Information.
          </p>
          <p>
            <strong>Creating an API Key:</strong> In Orchestrate, go to Settings
            → API Keys → Create New Key. Copy the key immediately as it
            won&apos;t be shown again.
          </p>
          <p>
            <strong>Troubleshooting:</strong> Ensure your network allows
            outbound connections to the Orchestrate API and that your API key
            has the necessary permissions.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
