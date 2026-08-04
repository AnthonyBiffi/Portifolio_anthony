import { notFound } from 'next/navigation'; import { findProject, projects } from '@/constants/projects'; import { ProjectDemo } from '@/components/project-demo';
export function generateStaticParams(){return projects.filter(project => !project.demoUrl).map(({slug})=>({slug}));}
export default async function ProjectPage({params}:{params:Promise<{slug:string}>}){const {slug}=await params; const project=findProject(slug); if(!project) notFound(); return <ProjectDemo project={project}/>;}
